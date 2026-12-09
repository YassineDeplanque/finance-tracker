import { pool } from "../config/db.js";

// Income and expenses share the same shape: only the table and the label
// column (source / category) differ.
const KINDS = {
    income: { table: "income", label: "source", name: "Income" },
    expenses: { table: "expenses", label: "category", name: "Expense" },
};

// Period filters, appended to "WHERE user_id = ?".
const PERIODS = {
    all: "",
    year: "AND YEAR(date) = YEAR(CURDATE())",
    month: "AND YEAR(date) = YEAR(CURDATE()) AND MONTH(date) = MONTH(CURDATE())",
    three: "AND DATE_FORMAT(date, '%Y-%m') >= DATE_FORMAT(CURDATE() - INTERVAL 2 MONTH, '%Y-%m')",
};

const serverError = (res, context, err) => {
    console.error(`Error ${context}:`, err);
    return res.status(500).json({ success: false, message: "Server error" });
};

const cleanNote = (note) => {
    if (typeof note !== "string") return null;
    const trimmed = note.trim().slice(0, 255);
    return trimmed || null;
};

const list = (kind, period) => async (req, res) => {
    const { table } = KINDS[kind];
    try {
        // recurring_name / recurring_kind: the subscription, bill... that added it
        const [rows] = await pool.execute(
            `SELECT t.*, r.name AS recurring_name, r.kind AS recurring_kind
             FROM ${table} t LEFT JOIN recurring r ON r.id = t.recurring_id
             WHERE t.user_id = ? ${PERIODS[period]} ORDER BY t.date DESC, t.id DESC`,
            [req.user.userId]
        );
        return res.status(200).json(rows);
    } catch (err) {
        return serverError(res, `listing ${table} (${period})`, err);
    }
};

const sum = (kind, period) => async (req, res) => {
    const { table } = KINDS[kind];
    try {
        const [rows] = await pool.execute(
            `SELECT COALESCE(SUM(amount), 0) AS total FROM ${table} WHERE user_id = ? ${PERIODS[period]}`,
            [req.user.userId]
        );
        return res.status(200).json(rows[0]);
    } catch (err) {
        return serverError(res, `summing ${table} (${period})`, err);
    }
};

const insert = (kind) => async (req, res) => {
    const { table, label, name } = KINDS[kind];
    const { amount, date, note } = req.body;
    const labelValue = req.body[label];

    if (!amount || !labelValue || !date) {
        return res.status(400).json({ success: false, message: `Amount, ${label} and date required.` });
    }

    try {
        const [result] = await pool.execute(
            `INSERT INTO ${table} (amount, ${label}, date, note, user_id) VALUES (?, ?, ?, ?, ?)`,
            [amount, labelValue, date, cleanNote(note), req.user.userId]
        );
        return res.status(201).json({ success: true, message: `${name} added`, id: result.insertId });
    } catch (err) {
        return serverError(res, `inserting into ${table}`, err);
    }
};

const edit = (kind) => async (req, res) => {
    const { table, label, name } = KINDS[kind];
    const { amount, date, note } = req.body;
    const labelValue = req.body[label];

    if (!amount || !labelValue || !date) {
        return res.status(400).json({ success: false, message: `Amount, ${label} and date required.` });
    }

    try {
        await pool.execute(
            `UPDATE ${table} SET amount = ?, ${label} = ?, date = ?, note = ? WHERE id = ? AND user_id = ?`,
            [amount, labelValue, date, cleanNote(note), req.params.id, req.user.userId]
        );
        return res.status(200).json({ success: true, message: `${name} updated` });
    } catch (err) {
        return serverError(res, `updating ${table}`, err);
    }
};

const remove = (kind) => async (req, res) => {
    const { table, name } = KINDS[kind];
    try {
        await pool.execute(`DELETE FROM ${table} WHERE id = ? AND user_id = ?`, [req.params.id, req.user.userId]);
        return res.status(200).json({ success: true, message: `${name} deleted` });
    } catch (err) {
        return serverError(res, `deleting from ${table}`, err);
    }
};

// ====================== INCOME ======================

export const getIncome = list("income", "all");
export const getSumIncome = sum("income", "all");
export const getIncomeThisYear = list("income", "year");
export const getSumIncomeThisYear = sum("income", "year");
export const getIncomeMonth = list("income", "month");
export const getSumIncomeMonth = sum("income", "month");
export const getIncomeThreeMonths = list("income", "three");
export const getSumIncomeThreeMonths = sum("income", "three");
export const insertIncome = insert("income");
export const editIncome = edit("income");
export const deleteIncome = remove("income");

// ====================== EXPENSES ======================

export const getExpenses = list("expenses", "all");
export const getSumExpenses = sum("expenses", "all");
export const getExpensesThisYear = list("expenses", "year");
export const getSumExpensesThisYear = sum("expenses", "year");
export const getExpensesMonth = list("expenses", "month");
export const getSumExpensesMonth = sum("expenses", "month");
export const getExpensesThreeMonths = list("expenses", "three");
export const getSumExpensesThreeMonths = sum("expenses", "three");
export const insertExpenses = insert("expenses");
export const editExpenses = edit("expenses");
export const deleteExpenses = remove("expenses");
