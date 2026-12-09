import { pool } from "../config/db.js";

// Dates are handled as "YYYY-MM-DD" strings to stay clear of time zones.

export const KINDS = ["subscription", "bill", "income"];
export const FREQUENCIES = ["weekly", "monthly", "yearly"];

// Safety net: at most this many payments are added per recurring payment in one run.
const MAX_PER_RUN = 120;

const pad = (n) => String(n).padStart(2, "0");
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12

export const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

// Today on the server's clock (set TZ in production, e.g. TZ=Europe/Paris).
export const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// n-th payment date of a schedule. Monthly payments on the 31st fall on the
// last day of shorter months, then go back to the 31st.
export function occurrence(start, frequency, n) {
    const [y, m, d] = start.split("-").map(Number);
    if (frequency === "weekly") {
        const date = new Date(Date.UTC(y, m - 1, d + 7 * n));
        return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }
    const total = m - 1 + (frequency === "yearly" ? 12 * n : n);
    const year = y + Math.floor(total / 12);
    const month = (total % 12) + 1;
    return `${year}-${pad(month)}-${pad(Math.min(d, daysInMonth(year, month)))}`;
}

// First payment date of the schedule on or after `from` (string compare works on YYYY-MM-DD).
export function firstOnOrAfter(start, frequency, from) {
    if (from <= start) return start;
    // jump close to the answer, then step
    const days = (Date.parse(from) - Date.parse(start)) / 86400000;
    const per = { weekly: 7, monthly: 31, yearly: 366 }[frequency];
    let n = Math.max(0, Math.floor(days / per) - 1);
    let date = occurrence(start, frequency, n);
    while (date < from) date = occurrence(start, frequency, ++n);
    return date;
}

const nextDay = (day) => {
    const d = new Date(Date.parse(day) + 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

export const firstAfter = (start, frequency, day) => firstOnOrAfter(start, frequency, nextDay(day));

const TABLES = {
    income: { table: "income", label: "source" },
    expense: { table: "expenses", label: "category" },
};
export const tableFor = (kind) => TABLES[kind === "income" ? "income" : "expense"];

// Note written on each generated transaction: "Netflix" or "Netflix · family plan"
const noteFor = (rule) => [rule.name, rule.note].filter(Boolean).join(" · ").slice(0, 255);

const SELECT_DUE = `SELECT id, user_id, kind, name, label, amount, frequency, note,
    DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
    DATE_FORMAT(next_date, '%Y-%m-%d') AS next_date,
    DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date
  FROM recurring`;

/**
 * Adds every payment that is due (next_date <= today) as a transaction and
 * moves next_date forward. Safe to call often and concurrently: each rule is
 * locked while it is processed. Returns the number of transactions added.
 */
export async function runDueRecurring(userId = null) {
    const day = today();
    const [due] = await pool.execute(
        `SELECT id FROM recurring WHERE active = 1 AND next_date <= ? ${userId ? "AND user_id = ?" : ""}
         AND (end_date IS NULL OR next_date <= end_date)`,
        userId ? [day, userId] : [day]
    );

    let created = 0;
    for (const { id } of due) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();
            const [[rule]] = await conn.execute(`${SELECT_DUE} WHERE id = ? AND active = 1 FOR UPDATE`, [id]);
            if (!rule) {
                await conn.rollback();
                continue;
            }
            const { table, label } = tableFor(rule.kind);
            let next = rule.next_date;
            let count = 0;
            while (next <= day && (!rule.end_date || next <= rule.end_date) && count < MAX_PER_RUN) {
                await conn.execute(
                    `INSERT INTO ${table} (amount, ${label}, date, note, user_id, recurring_id) VALUES (?, ?, ?, ?, ?, ?)`,
                    [rule.amount, rule.label, next, noteFor(rule), rule.user_id, rule.id]
                );
                count++;
                next = firstAfter(rule.start_date, rule.frequency, next);
            }
            await conn.execute("UPDATE recurring SET next_date = ? WHERE id = ?", [next, rule.id]);
            await conn.commit();
            created += count;
        } catch (err) {
            await conn.rollback().catch(() => {});
            console.error(`Error running recurring payment ${id}:`, err);
        } finally {
            conn.release();
        }
    }
    return created;
}

// Runs for every user now, then every hour.
export function startRecurringScheduler() {
    const run = () =>
        runDueRecurring()
            .then((n) => n > 0 && console.log(`Recurring payments: ${n} transaction(s) added`))
            .catch((err) => console.error("Recurring payments run failed:", err));
    run();
    return setInterval(run, 60 * 60 * 1000);
}
