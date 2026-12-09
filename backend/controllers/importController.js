import { pool } from "../config/db.js";
import { isDay } from "../lib/recurring.js";

const MAX_ROWS = 2000;
const MATCH_DAYS = 3; // a bank line can be booked a few days after the payment

const serverError = (res, context, err) => {
    console.error(`Error ${context}:`, err);
    return res.status(500).json({ success: false, message: "Server error" });
};

const TABLES = {
    expense: { table: "expenses", label: "category" },
    income: { table: "income", label: "source" },
};

const cents = (n) => Math.round(Number(n) * 100);
const shiftDay = (day, n) => {
    const d = new Date(Date.parse(day) + n * 86400000);
    return d.toISOString().slice(0, 10);
};
const dayDiff = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;

// rows: [{ external_id, date, amount }], amount < 0 for money going out.
function readRows(body) {
    const rows = Array.isArray(body.rows) ? body.rows : null;
    if (!rows || rows.length === 0) return { error: "Nothing to import." };
    if (rows.length > MAX_ROWS) return { error: `Import at most ${MAX_ROWS} lines at a time.` };
    for (const r of rows) {
        if (!isDay(r.date) || !Number.isFinite(Number(r.amount)) || Number(r.amount) === 0) {
            return { error: "Some lines have no valid date or amount." };
        }
        if (typeof r.external_id !== "string" || !r.external_id || r.external_id.length > 64) {
            return { error: "Some lines have no id." };
        }
    }
    return { rows };
}

/**
 * For each statement line, tells whether it is:
 * - "imported": already imported before (same external id)
 * - "match":    probably already in the app (same amount, within 3 days), e.g.
 *               added by hand or by a recurring payment
 * - "new"
 * Also returns the categories learnt from previous imports.
 */
export const previewImport = async (req, res) => {
    const { rows, error } = readRows(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const userId = req.user.userId;

    try {
        const ids = rows.map((r) => r.external_id);
        const days = rows.map((r) => r.date).sort();
        const from = shiftDay(days[0], -MATCH_DAYS);
        const to = shiftDay(days[days.length - 1], MATCH_DAYS);

        const imported = new Set();
        const candidates = { expense: [], income: [] };
        for (const [type, { table, label }] of Object.entries(TABLES)) {
            const [done] = await pool.query(
                `SELECT external_id FROM ${table} WHERE user_id = ? AND external_id IN (?)`,
                [userId, ids]
            );
            done.forEach((d) => imported.add(d.external_id));

            const [existing] = await pool.execute(
                `SELECT t.id, t.amount, t.${label} AS label, t.note, r.name,
                        DATE_FORMAT(t.date, '%Y-%m-%d') AS date
                 FROM ${table} t LEFT JOIN recurring r ON r.id = t.recurring_id
                 WHERE t.user_id = ? AND t.external_id IS NULL AND t.date BETWEEN ? AND ?`,
                [userId, from, to]
            );
            candidates[type] = existing;
        }

        // each existing transaction can only match one line, closest date first
        const used = new Set();
        const result = rows.map((r) => {
            if (imported.has(r.external_id)) return { external_id: r.external_id, status: "imported" };
            const type = Number(r.amount) < 0 ? "expense" : "income";
            const want = Math.abs(cents(r.amount));
            const match = candidates[type]
                .filter((t) => !used.has(`${type}-${t.id}`) && cents(t.amount) === want && dayDiff(t.date, r.date) <= MATCH_DAYS)
                .sort((a, b) => dayDiff(a.date, r.date) - dayDiff(b.date, r.date))[0];
            if (!match) return { external_id: r.external_id, status: "new" };
            used.add(`${type}-${match.id}`);
            return {
                external_id: r.external_id,
                status: "match",
                match: { id: match.id, type, label: match.label, name: match.name || "", note: match.note || "", date: match.date },
            };
        });

        const [rules] = await pool.execute("SELECT type, keyword, category FROM import_rule WHERE user_id = ?", [userId]);
        return res.status(200).json({ success: true, rows: result, rules });
    } catch (err) {
        return serverError(res, "previewing an import", err);
    }
};

/**
 * rows: [{ external_id, date, amount (signed), label, note, match_id? }]
 * - with match_id: the existing transaction is linked to the line (no new one)
 * - otherwise a transaction is added (skipped if that line was imported already)
 * rules: [{ type, keyword, category }] learnt from the user's choices.
 */
export const importRows = async (req, res) => {
    const { rows, error } = readRows(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    for (const r of rows) {
        if (!r.match_id && !String(r.label || "").trim()) {
            return res.status(400).json({ success: false, message: "Every line needs a category." });
        }
    }
    const rules = Array.isArray(req.body.rules) ? req.body.rules.slice(0, 500) : [];
    const userId = req.user.userId;

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        let added = 0;
        let linked = 0;
        for (const r of rows) {
            const type = Number(r.amount) < 0 ? "expense" : "income";
            const { table, label } = TABLES[type];
            if (r.match_id) {
                const [result] = await conn.execute(
                    `UPDATE ${table} SET external_id = ? WHERE id = ? AND user_id = ? AND external_id IS NULL`,
                    [r.external_id, r.match_id, userId]
                );
                linked += result.affectedRows;
                continue;
            }
            const note = typeof r.note === "string" && r.note.trim() ? r.note.trim().slice(0, 255) : null;
            const [result] = await conn.execute(
                `INSERT IGNORE INTO ${table} (amount, ${label}, date, note, user_id, external_id) VALUES (?, ?, ?, ?, ?, ?)`,
                [Math.abs(Number(r.amount)), String(r.label).trim().slice(0, 255), r.date, note, userId, r.external_id]
            );
            added += result.affectedRows;
        }

        for (const rule of rules) {
            const keyword = String(rule.keyword || "").trim().toUpperCase().slice(0, 100);
            const category = String(rule.category || "").trim().slice(0, 255);
            const type = rule.type === "income" ? "income" : "expense";
            if (keyword.length < 3 || !category) continue;
            await conn.execute(
                `INSERT INTO import_rule (user_id, type, keyword, category) VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE category = VALUES(category)`,
                [userId, type, keyword, category]
            );
        }

        await conn.commit();
        return res.status(200).json({ success: true, added, linked, skipped: rows.length - added - linked });
    } catch (err) {
        await conn.rollback().catch(() => {});
        return serverError(res, "importing transactions", err);
    } finally {
        conn.release();
    }
};

// ---------- categories learnt from imports (managed in Settings) ----------

export const getRules = async (req, res) => {
    try {
        const [rows] = await pool.execute(
            "SELECT id, type, keyword, category FROM import_rule WHERE user_id = ? ORDER BY type, keyword",
            [req.user.userId]
        );
        return res.status(200).json(rows);
    } catch (err) {
        return serverError(res, "listing import rules", err);
    }
};

export const updateRule = async (req, res) => {
    const category = String(req.body.category || "").trim().slice(0, 255);
    if (!category) return res.status(400).json({ success: false, message: "Pick a category." });
    try {
        await pool.execute("UPDATE import_rule SET category = ? WHERE id = ? AND user_id = ?", [
            category,
            req.params.id,
            req.user.userId,
        ]);
        return res.status(200).json({ success: true, message: "Rule updated" });
    } catch (err) {
        return serverError(res, "updating an import rule", err);
    }
};

export const deleteRule = async (req, res) => {
    try {
        await pool.execute("DELETE FROM import_rule WHERE id = ? AND user_id = ?", [req.params.id, req.user.userId]);
        return res.status(200).json({ success: true, message: "Rule deleted" });
    } catch (err) {
        return serverError(res, "deleting an import rule", err);
    }
};
