// Applies the SQL files of backend/migrations/ that this database hasn't had yet,
// in order, when the server starts. Applied files are listed in `schema_migrations`.
//
// Every statement is applied on its own. One whose change is already there
// (column, key or table that exists) is skipped, so a database that was updated
// by hand, or created from an up-to-date finance.sql, is handled too.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../config/db.js";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

// "already done" errors: duplicate column, key, table, foreign key
const ALREADY_THERE = new Set([
    "ER_DUP_FIELDNAME",
    "ER_DUP_KEYNAME",
    "ER_TABLE_EXISTS_ERROR",
    "ER_FK_DUP_NAME",
    "ER_DUP_INDEX",
]);

// SQL file → statements (comments removed, split on ";" at the end of a line)
const statementsOf = (sql) =>
    sql
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .split(/;\s*(?:\n|$)/)
        .map((s) => s.trim())
        .filter(Boolean);

export async function runMigrations() {
    await pool.query(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
            name varchar(255) NOT NULL PRIMARY KEY,
            applied_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`
    );
    const [rows] = await pool.query("SELECT name FROM schema_migrations");
    const done = new Set(rows.map((r) => r.name));
    const files = fs
        .readdirSync(DIR)
        .filter((f) => f.endsWith(".sql"))
        .sort();

    const applied = [];
    for (const file of files) {
        if (done.has(file)) continue;
        for (const statement of statementsOf(fs.readFileSync(path.join(DIR, file), "utf8"))) {
            try {
                await pool.query(statement);
            } catch (err) {
                if (!ALREADY_THERE.has(err.code)) {
                    throw new Error(`Migration ${file} failed: ${err.message}`);
                }
            }
        }
        await pool.query("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
        applied.push(file);
    }
    return applied;
}
