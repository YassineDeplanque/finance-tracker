import { pool } from "../config/db.js";
import {
    FREQUENCIES,
    KINDS,
    firstOnOrAfter,
    isDay,
    occurrence,
    runDueRecurring,
    tableFor,
    today,
} from "../lib/recurring.js";

const serverError = (res, context, err) => {
    console.error(`Error ${context}:`, err);
    return res.status(500).json({ success: false, message: "Server error" });
};

const SELECT = `SELECT r.id, r.kind, r.name, r.label, r.amount, r.frequency, r.active, r.note,
    DATE_FORMAT(r.start_date, '%Y-%m-%d') AS start_date,
    DATE_FORMAT(r.next_date, '%Y-%m-%d') AS next_date,
    DATE_FORMAT(r.end_date, '%Y-%m-%d') AS end_date
  FROM recurring r`;

// Validates the body; returns { values } or { error }.
function readBody(body) {
    const kind = body.kind;
    const name = String(body.name || "").trim().slice(0, 100);
    const label = kind === "income" ? name : String(body.label || "").trim().slice(0, 255);
    const amount = Number(body.amount);
    const frequency = body.frequency;
    const start_date = body.start_date;
    const end_date = body.end_date || null;
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 255) : null;

    if (!KINDS.includes(kind)) return { error: "Unknown type of recurring payment." };
    if (!name) return { error: "Give it a name." };
    if (!label) return { error: "Pick a category." };
    if (!(amount > 0)) return { error: "Enter an amount greater than 0." };
    if (!FREQUENCIES.includes(frequency)) return { error: "Pick how often it repeats." };
    if (!isDay(start_date)) return { error: "Pick the date of the first payment." };
    if (end_date && (!isDay(end_date) || end_date < start_date)) {
        return { error: "The end date must come after the first payment." };
    }
    return { values: { kind, name, label, amount, frequency, start_date, end_date, note } };
}

// Date of the last transaction this rule added, or null.
async function lastGenerated(rule, userId) {
    const { table } = tableFor(rule.kind);
    const [[row]] = await pool.execute(
        `SELECT DATE_FORMAT(MAX(date), '%Y-%m-%d') AS last FROM ${table} WHERE recurring_id = ? AND user_id = ?`,
        [rule.id, userId]
    );
    return row.last;
}

// Next payment from today on, at least one full period after the last one
// added (moving the rent from the 2nd to the 5th must not charge it twice).
const resumeDate = (rule, last) => {
    const fromToday = firstOnOrAfter(rule.start_date, rule.frequency, today());
    if (!last) return fromToday;
    const afterLast = firstOnOrAfter(rule.start_date, rule.frequency, occurrence(last, rule.frequency, 1));
    return afterLast > fromToday ? afterLast : fromToday;
};

async function findRule(id, userId) {
    const [[rule]] = await pool.execute(`${SELECT} WHERE r.id = ? AND r.user_id = ?`, [id, userId]);
    return rule || null;
}

export const getRecurring = async (req, res) => {
    try {
        await runDueRecurring(req.user.userId);
        const [rows] = await pool.execute(
            `${SELECT} WHERE r.user_id = ? ORDER BY r.active DESC, r.next_date, r.name`,
            [req.user.userId]
        );
        return res.status(200).json(rows.map((r) => ({ ...r, active: !!r.active })));
    } catch (err) {
        return serverError(res, "listing recurring payments", err);
    }
};

// body.backfill === false: a first payment in the past only counts from today on.
export const createRecurring = async (req, res) => {
    const { values, error } = readBody(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    const next_date =
        req.body.backfill === false ? firstOnOrAfter(values.start_date, values.frequency, today()) : values.start_date;

    try {
        const [result] = await pool.execute(
            `INSERT INTO recurring (user_id, kind, name, label, amount, frequency, start_date, next_date, end_date, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.userId,
                values.kind,
                values.name,
                values.label,
                values.amount,
                values.frequency,
                values.start_date,
                next_date,
                values.end_date,
                values.note,
            ]
        );
        // Past transactions this recurring payment was detected from get linked to it
        const link = Array.isArray(req.body.link_ids) ? req.body.link_ids.map(Number).filter(Number.isInteger).slice(0, 200) : [];
        if (link.length) {
            const { table } = tableFor(values.kind);
            await pool.query(`UPDATE ${table} SET recurring_id = ? WHERE user_id = ? AND recurring_id IS NULL AND id IN (?)`, [
                result.insertId,
                req.user.userId,
                link,
            ]);
        }
        const created = await runDueRecurring(req.user.userId);
        const rule = await findRule(result.insertId, req.user.userId);
        return res.status(201).json({ success: true, message: "Recurring payment added", created, recurring: rule });
    } catch (err) {
        return serverError(res, "creating a recurring payment", err);
    }
};

// Changes apply to future payments; transactions already added stay as they are.
export const updateRecurring = async (req, res) => {
    const { values, error } = readBody(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    try {
        const rule = await findRule(req.params.id, req.user.userId);
        if (!rule) return res.status(404).json({ success: false, message: "Recurring payment not found." });
        if ((rule.kind === "income") !== (values.kind === "income")) {
            return res.status(400).json({ success: false, message: "An income can't become an expense." });
        }

        let next_date = rule.next_date;
        if (values.start_date !== rule.start_date || values.frequency !== rule.frequency) {
            const updated = { ...rule, ...values };
            next_date = resumeDate(updated, await lastGenerated(rule, req.user.userId));
        }

        await pool.execute(
            `UPDATE recurring SET kind = ?, name = ?, label = ?, amount = ?, frequency = ?, start_date = ?,
             next_date = ?, end_date = ?, note = ? WHERE id = ? AND user_id = ?`,
            [
                values.kind,
                values.name,
                values.label,
                values.amount,
                values.frequency,
                values.start_date,
                next_date,
                values.end_date,
                values.note,
                rule.id,
                req.user.userId,
            ]
        );
        const created = await runDueRecurring(req.user.userId);
        return res.status(200).json({
            success: true,
            message: "Recurring payment updated",
            created,
            recurring: await findRule(rule.id, req.user.userId),
        });
    } catch (err) {
        return serverError(res, "updating a recurring payment", err);
    }
};

// Pause / resume. Payments missed while paused are skipped.
export const setRecurringActive = async (req, res) => {
    const active = !!req.body.active;
    try {
        const rule = await findRule(req.params.id, req.user.userId);
        if (!rule) return res.status(404).json({ success: false, message: "Recurring payment not found." });

        const next_date = active && !rule.active ? resumeDate(rule, await lastGenerated(rule, req.user.userId)) : rule.next_date;
        await pool.execute("UPDATE recurring SET active = ?, next_date = ? WHERE id = ? AND user_id = ?", [
            active ? 1 : 0,
            next_date,
            rule.id,
            req.user.userId,
        ]);
        const created = active ? await runDueRecurring(req.user.userId) : 0;
        return res.status(200).json({ success: true, message: active ? "Resumed" : "Paused", created });
    } catch (err) {
        return serverError(res, "pausing a recurring payment", err);
    }
};

// Transactions already added stay in the history.
export const deleteRecurring = async (req, res) => {
    try {
        await pool.execute("DELETE FROM recurring WHERE id = ? AND user_id = ?", [req.params.id, req.user.userId]);
        return res.status(200).json({ success: true, message: "Recurring payment deleted" });
    } catch (err) {
        return serverError(res, "deleting a recurring payment", err);
    }
};

// Called by the app on load so due payments show up right away.
export const runRecurring = async (req, res) => {
    try {
        const created = await runDueRecurring(req.user.userId);
        return res.status(200).json({ success: true, created });
    } catch (err) {
        return serverError(res, "running recurring payments", err);
    }
};
