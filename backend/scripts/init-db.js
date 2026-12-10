// Creates an empty database on the new server and builds every table with the
// migrations (the same ones the API runs when it starts). No data is copied.
// Run from backend/: node scripts/init-db.js
// Uses the TO_* connection details of backend/.env.copy.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = dotenv.parse(fs.readFileSync(path.join(here, "..", ".env.copy")));

// Create the database itself (the migrations need it to exist)
const server = await mysql.createConnection({
    host: env.TO_HOST,
    port: Number(env.TO_PORT || 4000),
    user: env.TO_USER,
    password: env.TO_PASS,
    ssl: { minVersion: "TLSv1.2", rejectUnauthorized: false },
});
await server.query(`CREATE DATABASE IF NOT EXISTS \`${env.TO_NAME}\``);
await server.end();
console.log(`✓ Database ${env.TO_NAME} ready on ${env.TO_HOST}`);

// Point the app's connection at the new server, then run its migrations
Object.assign(process.env, {
    DB_HOST: env.TO_HOST,
    DB_PORT: env.TO_PORT || "4000",
    DB_USER: env.TO_USER,
    DB_PASS: env.TO_PASS,
    DB_NAME: env.TO_NAME,
    DB_SSL: "true",
});
const { pool } = await import("../config/db.js");
const { runMigrations } = await import("../lib/migrate.js");
const applied = await runMigrations();
console.log(`✓ Migrations applied: ${applied.join(", ") || "none (already up to date)"}`);
const [tables] = await pool.query("SHOW TABLES");
console.log(`✓ Tables: ${tables.map((t) => Object.values(t)[0]).join(", ")}`);
await pool.end();
