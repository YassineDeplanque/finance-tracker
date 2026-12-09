import { pool } from "../config/db.js";

export const getBudgets = async (req, res) => {
    try {
        const [rows] = await pool.execute(
            "SELECT category, amount FROM budget WHERE user_id = ? ORDER BY category",
            [req.user.userId]
        );
        return res.status(200).json(rows);
    } catch (err) {
        console.error("Error getting budgets:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Create or replace the monthly budget of one category.
export const setBudget = async (req, res) => {
    const category = String(req.body.category || "").trim();
    const amount = Number(req.body.amount);

    if (!category || !(amount > 0)) {
        return res.status(400).json({ success: false, message: "Category and a positive amount required." });
    }

    try {
        await pool.execute(
            `INSERT INTO budget (user_id, category, amount) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE amount = VALUES(amount)`,
            [req.user.userId, category, amount]
        );
        return res.status(200).json({ success: true, message: "Budget saved" });
    } catch (err) {
        console.error("Error saving budget:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export const deleteBudget = async (req, res) => {
    try {
        await pool.execute("DELETE FROM budget WHERE user_id = ? AND category = ?", [
            req.user.userId,
            req.params.category,
        ]);
        return res.status(200).json({ success: true, message: "Budget removed" });
    } catch (err) {
        console.error("Error deleting budget:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};
