import { pool } from "../config/db.js";
import argon2 from "argon2";
import jwt from "jsonwebtoken";

// ====================== REGISTER ======================

export const insertUser = async (req, res) => {
    let { name, lastname, email, password } = req.body;

    if (!name || !lastname || !email || !password) {
        return res.status(400).json({
            success: false,
            message: "All fields must be filled."
        });
    }

    try {
        const [existing] = await pool.execute("SELECT id FROM user WHERE email = ?", [email]);

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "An account already exists with this email."
            });
        }

        const hash = await argon2.hash(password, { type: argon2.argon2id });

        const query = `
            INSERT INTO user (name, lastname, email, password)
            VALUES (?, ?, ?, ?)
        `;

        await pool.execute(query, [
            name,
            lastname,
            email,
            hash
        ]);

        return res.status(201).json({
            success: true,
            message: "User inserted"
        });

    } catch (err) {
        console.error("Error inserting user:", err);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

// ====================== LOGIN (JWT VERSION) ======================

export const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            success: false,
            message: "All fields must be filled."
        });
    }

    try {
        const query = "SELECT * FROM user WHERE email = ?";
        const [result] = await pool.execute(query, [email]);

        if (result.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Email or password incorrect."
            });
        }

        const user = result[0];

        const passwordValid = await argon2.verify(user.password, password);

        if (!passwordValid) {
            return res.status(401).json({
                success: false,
                message: "Email or password incorrect."
            });
        }

        const token = jwt.sign(
            {
                userId: user.id,
                email: user.email
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "User logged in",
            token,
            user: {
                id: user.id,
                name: user.name,
                lastname: user.lastname,
                email: user.email
            }
        });

    } catch (err) {
        console.error("Error login user:", err);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

// ====================== LOGOUT (JWT VERSION) ======================

export const logout = (req, res) => {
    return res.status(200).json({
        success: true,
        message: "Logged out"
    });
};

// ====================== ACCOUNT ======================

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u) => ({ id: u.id, name: u.name, lastname: u.lastname, email: u.email });

const findUser = async (id) => {
    const [rows] = await pool.execute("SELECT * FROM user WHERE id = ?", [id]);
    return rows[0];
};

export const getMe = async (req, res) => {
    try {
        const user = await findUser(req.user.userId);
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        return res.status(200).json({ success: true, user: publicUser(user) });
    } catch (err) {
        console.error("Error getting account:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export const updateMe = async (req, res) => {
    const name = String(req.body.name || "").trim();
    const lastname = String(req.body.lastname || "").trim();
    const email = String(req.body.email || "").trim();

    if (!name || !lastname || !EMAIL_RE.test(email)) {
        return res.status(400).json({ success: false, message: "First name, last name and a valid email required." });
    }

    try {
        const [taken] = await pool.execute("SELECT id FROM user WHERE email = ? AND id <> ?", [email, req.user.userId]);
        if (taken.length > 0) {
            return res.status(409).json({ success: false, message: "An account already exists with this email." });
        }

        await pool.execute("UPDATE user SET name = ?, lastname = ?, email = ? WHERE id = ?", [
            name, lastname, email, req.user.userId
        ]);

        return res.status(200).json({ success: true, message: "Profile updated", user: publicUser({ id: req.user.userId, name, lastname, email }) });
    } catch (err) {
        console.error("Error updating account:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword || String(newPassword).length < 8) {
        return res.status(400).json({ success: false, message: "Current password and a new password of at least 8 characters required." });
    }

    try {
        const user = await findUser(req.user.userId);
        if (!user || !(await argon2.verify(user.password, currentPassword))) {
            return res.status(400).json({ success: false, message: "Current password is incorrect." });
        }

        const hash = await argon2.hash(newPassword, { type: argon2.argon2id });
        await pool.execute("UPDATE user SET password = ? WHERE id = ?", [hash, user.id]);

        return res.status(200).json({ success: true, message: "Password changed" });
    } catch (err) {
        console.error("Error changing password:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Deletes the account; income, expenses and budgets go with it (ON DELETE CASCADE).
export const deleteMe = async (req, res) => {
    const { password } = req.body;

    if (!password) {
        return res.status(400).json({ success: false, message: "Password required." });
    }

    try {
        const user = await findUser(req.user.userId);
        if (!user || !(await argon2.verify(user.password, password))) {
            return res.status(400).json({ success: false, message: "Password is incorrect." });
        }

        await pool.execute("DELETE FROM user WHERE id = ?", [user.id]);

        return res.status(200).json({ success: true, message: "Account deleted" });
    } catch (err) {
        console.error("Error deleting account:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};
