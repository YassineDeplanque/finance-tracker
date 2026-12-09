import { pool } from "../config/db.js";
import { isDay } from "../lib/recurring.js";

const COLORS = ["#3b66f5", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4", "#ef4444", "#64748b"];

const serverError = (res, context, err) => {
    console.error(`Error ${context}:`, err);
    return res.status(500).json({ success: false, message: "Server error" });
};

const SELECT = `SELECT id, name, target, saved, color, DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline,
    DATE_FORMAT(created_at, '%Y-%m-%d') AS created_at FROM goal`;

function readBody(body) {
    const name = String(body.name || "").trim().slice(0, 100);
    const target = Number(body.target);
    const deadline = body.deadline || null;
    const color = COLORS.includes(body.color) ? body.color : COLORS[0];
    if (!name) return { error: "Give your goal a name." };
    if (!(target > 0)) return { error: "Enter a target amount greater than 0." };
    if (deadline && !isDay(deadline)) return { error: "Pick a valid date." };
    return { values: { name, target, deadline, color } };
}

export const getGoals = async (req, res) => {
    try {
        const [rows] = await pool.execute(`${SELECT} WHERE user_id = ? ORDER BY saved >= target, deadline IS NULL, deadline, id`, [
            req.user.userId,
        ]);
        return res.status(200).json(rows);
    } catch (err) {
        return serverError(res, "listing goals", err);
    }
};

export const createGoal = async (req, res) => {
    const { values, error } = readBody(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const saved = Math.max(0, Number(req.body.saved) || 0);
    try {
        const [result] = await pool.execute(
            "INSERT INTO goal (user_id, name, target, saved, deadline, color) VALUES (?, ?, ?, ?, ?, ?)",
            [req.user.userId, values.name, values.target, saved, values.deadline, values.color]
        );
        return res.status(201).json({ success: true, message: "Goal added", id: result.insertId });
    } catch (err) {
        return serverError(res, "creating a goal", err);
    }
};

export const updateGoal = async (req, res) => {
    const { values, error } = readBody(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    try {
        await pool.execute("UPDATE goal SET name = ?, target = ?, deadline = ?, color = ? WHERE id = ? AND user_id = ?", [
            values.name,
            values.target,
            values.deadline,
            values.color,
            req.params.id,
            req.user.userId,
        ]);
        return res.status(200).json({ success: true, message: "Goal updated" });
    } catch (err) {
        return serverError(res, "updating a goal", err);
    }
};

// body.amount > 0 puts money aside, < 0 takes some out (never below 0).
export const moveGoalMoney = async (req, res) => {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount === 0) {
        return res.status(400).json({ success: false, message: "Enter an amount." });
    }
    try {
        const [result] = await pool.execute(
            "UPDATE goal SET saved = GREATEST(0, saved + ?) WHERE id = ? AND user_id = ?",
            [amount, req.params.id, req.user.userId]
        );
        if (!result.affectedRows) return res.status(404).json({ success: false, message: "Goal not found." });
        const [[goal]] = await pool.execute(`${SELECT} WHERE id = ?`, [req.params.id]);
        return res.status(200).json({ success: true, goal });
    } catch (err) {
        return serverError(res, "moving money on a goal", err);
    }
};

export const deleteGoal = async (req, res) => {
    try {
        await pool.execute("DELETE FROM goal WHERE id = ? AND user_id = ?", [req.params.id, req.user.userId]);
        return res.status(200).json({ success: true, message: "Goal deleted" });
    } catch (err) {
        return serverError(res, "deleting a goal", err);
    }
};
