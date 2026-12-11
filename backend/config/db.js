import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

export const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    // DECIMAL columns come back as numbers instead of strings
    decimalNumbers: true,

    // Hosted databases need SSL: set DB_SSL=true in production. The server's
    // certificate is checked (TiDB Cloud's is a public Let's Encrypt one), so
    // nobody between the API and the database can read or change the traffic.
    ...(process.env.DB_SSL === "true" && {
        ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true }
    })
});