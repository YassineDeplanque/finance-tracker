// One-off copy of the whole database to a new MySQL-compatible server
// (Aiven → TiDB Cloud). Run from backend/:
//
//   node scripts/copy-db.js            copy everything
//   node scripts/copy-db.js --check    only connect to both and count rows
//
// Connection details are read from backend/.env.copy (never committed):
//   FROM_HOST, FROM_PORT, FROM_USER, FROM_PASS, FROM_NAME
//   TO_HOST,   TO_PORT,   TO_USER,   TO_PASS,   TO_NAME
// Both connections use TLS. The source is only read; the target database is
// created if needed and must be empty (the script stops otherwise).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, "..", ".env.copy");
if (!fs.existsSync(envFile)) {
    console.error(`Missing ${envFile}: copy .env.copy.example and fill it in.`);
    process.exit(1);
}
const env = dotenv.parse(fs.readFileSync(envFile));
const CHECK_ONLY = process.argv.includes("--check");

// Parents before children, so foreign keys always find their row
const TABLES = ["user", "recurring", "income", "expenses", "budget", "import_rule", "goal", "schema_migrations"];

const connect = (p, withDb = true) =>
    mysql.createConnection({
        host: env[`${p}_HOST`],
        port: Number(env[`${p}_PORT`] || 3306),
        user: env[`${p}_USER`],
        password: env[`${p}_PASS`],
        ...(withDb && { database: env[`${p}_NAME`] }),
        ssl: { minVersion: "TLSv1.2", rejectUnauthorized: false },
        decimalNumbers: true,
        dateStrings: true, // copy dates exactly as stored, no time zone shift
    });

const count = async (db, table) => {
    try {
        const [[row]] = await db.query(`SELECT COUNT(*) AS n FROM \`${table}\``);
        return row.n;
    } catch (err) {
        if (err.code === "ER_NO_SUCH_TABLE") return null;
        throw err;
    }
};

async function main() {
    for (const p of ["FROM", "TO"]) {
        const missing = ["HOST", "USER", "PASS", "NAME"].filter((k) => !env[`${p}_${k}`]);
        if (missing.length) throw new Error(`.env.copy is missing ${missing.map((k) => `${p}_${k}`).join(", ")}`);
    }

    const from = await connect("FROM");
    console.log(`✓ Connected to the source (${env.FROM_HOST})`);

    // Target: create the database if it isn't there yet
    const server = await connect("TO", false);
    await server.query(`CREATE DATABASE IF NOT EXISTS \`${env.TO_NAME}\``);
    await server.end();
    const to = await connect("TO");
    console.log(`✓ Connected to the target (${env.TO_HOST}), database ${env.TO_NAME}`);

    const sourceCounts = {};
    for (const t of TABLES) sourceCounts[t] = await count(from, t);
    console.log("\nRows in the source:");
    TABLES.forEach((t) => console.log(`  ${t.padEnd(18)} ${sourceCounts[t] ?? "(no table)"}`));

    const busy = [];
    for (const t of TABLES) if ((await count(to, t)) > 0) busy.push(t);
    if (busy.length) throw new Error(`The target already has data in: ${busy.join(", ")}. Nothing was copied.`);

    if (CHECK_ONLY) {
        console.log("\n--check: both connections work, nothing was copied.");
        await Promise.all([from.end(), to.end()]);
        return;
    }

    await to.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const t of TABLES) {
        if (sourceCounts[t] === null) continue;
        // Same table definition as the source
        const [[def]] = await from.query(`SHOW CREATE TABLE \`${t}\``);
        await to.query(`DROP TABLE IF EXISTS \`${t}\``);
        await to.query(def["Create Table"]);

        const [rows] = await from.query(`SELECT * FROM \`${t}\``);
        for (let i = 0; i < rows.length; i += 500) {
            const batch = rows.slice(i, i + 500);
            const cols = Object.keys(batch[0]);
            await to.query(
                `INSERT INTO \`${t}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES ?`,
                [batch.map((r) => cols.map((c) => r[c]))]
            );
        }
        // Next ids continue after the copied ones
        if (rows.length && "id" in rows[0]) {
            const next = Math.max(...rows.map((r) => r.id)) + 1;
            await to.query(`ALTER TABLE \`${t}\` AUTO_INCREMENT = ${next}`);
        }
        const copied = await count(to, t);
        if (copied !== sourceCounts[t]) throw new Error(`${t}: ${copied} rows copied, ${sourceCounts[t]} expected`);
        console.log(`✓ ${t}: ${copied} rows`);
    }
    await to.query("SET FOREIGN_KEY_CHECKS = 1");

    console.log("\nDone: every table was copied and the row counts match.");
    await Promise.all([from.end(), to.end()]);
}

main().catch((err) => {
    console.error(`\n✗ ${err.message}`);
    process.exit(1);
});
