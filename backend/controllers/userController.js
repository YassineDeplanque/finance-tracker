import { pool } from "../config/db.js";
import argon2 from "argon2";
import { signToken } from "../middlewares/auth.js";
import {
    newRecoveryKey, hashRecoveryKey, recoveryKeyMatches,
    newResetToken, hashResetToken, RESET_MINUTES,
} from "../lib/recovery.js";
import { sendMail, mailConfigured, appUrl } from "../lib/mailer.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIN_PASSWORD = 8;
const passwordOk = (p) => typeof p === "string" && p.length >= MIN_PASSWORD;

// ====================== REGISTER ======================

export const insertUser = async (req, res) => {
    const name = String(req.body.name || "").trim();
    const lastname = String(req.body.lastname || "").trim();
    const email = String(req.body.email || "").trim();
    const { password } = req.body;

    if (!name || !lastname || !email || !password) {
        return res.status(400).json({
            success: false,
            message: "All fields must be filled."
        });
    }
    if (!EMAIL_RE.test(email) || name.length > 100 || lastname.length > 100 || email.length > 255) {
        return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (!passwordOk(password)) {
        return res.status(400).json({ success: false, message: `Use at least ${MIN_PASSWORD} characters.` });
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

        // Shown once to the user, to reset the password without email
        const recoveryKey = newRecoveryKey();

        const query = `
            INSERT INTO user (name, lastname, email, password, recovery_hash)
            VALUES (?, ?, ?, ?, ?)
        `;

        await pool.execute(query, [
            name,
            lastname,
            email,
            hash,
            await hashRecoveryKey(recoveryKey)
        ]);

        return res.status(201).json({
            success: true,
            message: "User inserted",
            recoveryKey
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

        const token = signToken(user);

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

const publicUser = (u) => ({ id: u.id, name: u.name, lastname: u.lastname, email: u.email });

const findUser = async (id) => {
    const [rows] = await pool.execute("SELECT * FROM user WHERE id = ?", [id]);
    return rows[0];
};

export const getMe = async (req, res) => {
    try {
        const user = await findUser(req.user.userId);
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        return res.status(200).json({ success: true, user: publicUser(user), hasRecoveryKey: Boolean(user.recovery_hash) });
    } catch (err) {
        console.error("Error getting account:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

export const updateMe = async (req, res) => {
    const name = String(req.body.name || "").trim();
    const lastname = String(req.body.lastname || "").trim();
    const email = String(req.body.email || "").trim();

    if (!name || !lastname || !EMAIL_RE.test(email) || name.length > 100 || lastname.length > 100 || email.length > 255) {
        return res.status(400).json({ success: false, message: "First name, last name and a valid email required." });
    }

    try {
        // A new email lets "forgot password" send the reset link elsewhere: an
        // open session alone must not be enough to change it.
        const user = await findUser(req.user.userId);
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (email.toLowerCase() !== user.email.toLowerCase()) {
            const { password } = req.body;
            if (!password) {
                return res.status(400).json({ success: false, message: "Enter your password to change your email.", needPassword: true });
            }
            if (!(await argon2.verify(user.password, String(password)))) {
                return res.status(400).json({ success: false, message: "Password is incorrect.", needPassword: true });
            }
        }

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

    if (!currentPassword || !passwordOk(newPassword)) {
        return res.status(400).json({ success: false, message: "Current password and a new password of at least 8 characters required." });
    }

    try {
        const user = await findUser(req.user.userId);
        if (!user || !(await argon2.verify(user.password, currentPassword))) {
            return res.status(400).json({ success: false, message: "Current password is incorrect." });
        }

        // Signs out every other device; this one gets a fresh token
        await setPassword(user.id, newPassword);
        const token = signToken({ ...user, session_version: user.session_version + 1 });

        return res.status(200).json({ success: true, message: "Password changed", token });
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

// ====================== FORGOTTEN PASSWORD ======================

const setPassword = async (userId, password) => {
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    // A new password also cancels any reset link still pending, and ends every
    // session opened with the old one
    await pool.execute(
        "UPDATE user SET password = ?, reset_token_hash = NULL, reset_expires = NULL, session_version = session_version + 1 WHERE id = ?",
        [hash, userId]
    );
};

// Sends a one-time reset link. The answer is the same whether the account
// exists or not, so this can't be used to find out who has an account.
export const forgotPassword = async (req, res) => {
    const email = String(req.body.email || "").trim();
    if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (!mailConfigured()) {
        return res.status(503).json({ success: false, message: "Email reset isn't available right now. Use your recovery key instead." });
    }

    const sent = { success: true, message: "If an account exists for this email, a reset link is on its way." };
    try {
        const [rows] = await pool.execute(
            // recent: a link was already sent less than 2 minutes ago
            `SELECT id, name, email, reset_expires > DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${RESET_MINUTES - 2} MINUTE) AS recent
             FROM user WHERE email = ?`,
            [email]
        );
        const user = rows[0];
        if (!user || user.recent) return res.status(200).json(sent);

        const token = newResetToken();
        await pool.execute(
            `UPDATE user SET reset_token_hash = ?, reset_expires = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${RESET_MINUTES} MINUTE) WHERE id = ?`,
            [hashResetToken(token), user.id]
        );

        const link = `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
        await sendMail({
            to: user.email,
            subject: "Reset your BlueTrack password",
            text: `Hi ${user.name},\n\nTo choose a new BlueTrack password, open this link within ${RESET_MINUTES} minutes:\n${link}\n\nIf you didn't ask for this, ignore this email: your password stays the same.`,
            html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#0f172a">
  <h2 style="margin:0 0 16px">Reset your password</h2>
  <p>Hi ${escapeHtml(user.name)},</p>
  <p>To choose a new BlueTrack password, use the button below within ${RESET_MINUTES} minutes.</p>
  <p style="margin:28px 0"><a href="${link}" style="background:#3b66f5;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Choose a new password</a></p>
  <p style="color:#64748b;font-size:14px">If you didn't ask for this, ignore this email: your password stays the same.</p>
</div>`,
        });
        return res.status(200).json(sent);
    } catch (err) {
        console.error("Error sending reset link:", err.message);
        return res.status(502).json({ success: false, message: "The email couldn't be sent. Try again later or use your recovery key." });
    }
};

const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// New password from the emailed link
export const resetWithLink = async (req, res) => {
    const { token, password } = req.body;
    if (!token || !passwordOk(password)) {
        return res.status(400).json({ success: false, message: `A valid link and a password of at least ${MIN_PASSWORD} characters are required.` });
    }
    try {
        const [rows] = await pool.execute(
            "SELECT id FROM user WHERE reset_token_hash = ? AND reset_expires > UTC_TIMESTAMP()",
            [hashResetToken(token)]
        );
        if (!rows[0]) {
            return res.status(400).json({ success: false, message: "This link has expired or was already used. Ask for a new one." });
        }
        await setPassword(rows[0].id, password);
        return res.status(200).json({ success: true, message: "Password changed" });
    } catch (err) {
        console.error("Error resetting password:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// New password with the recovery key. The key is used up: a new one is
// returned, to be saved in its place.
export const resetWithKey = async (req, res) => {
    const email = String(req.body.email || "").trim();
    const { key, password } = req.body;
    if (!email || !key || !passwordOk(password)) {
        return res.status(400).json({ success: false, message: `Email, recovery key and a password of at least ${MIN_PASSWORD} characters are required.` });
    }
    try {
        const [rows] = await pool.execute("SELECT id, recovery_hash FROM user WHERE email = ?", [email]);
        const user = rows[0];
        if (!user || !(await recoveryKeyMatches(user.recovery_hash, key))) {
            return res.status(400).json({ success: false, message: "Email or recovery key incorrect." });
        }
        const recoveryKey = newRecoveryKey();
        await setPassword(user.id, password);
        await pool.execute("UPDATE user SET recovery_hash = ? WHERE id = ?", [await hashRecoveryKey(recoveryKey), user.id]);
        return res.status(200).json({ success: true, message: "Password changed", recoveryKey });
    } catch (err) {
        console.error("Error resetting password with key:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};

// Replaces the recovery key (the old one stops working). Asks for the
// password, so a session left open can't be used to take over the account.
export const renewRecoveryKey = async (req, res) => {
    const { password } = req.body;
    if (!password) return res.status(400).json({ success: false, message: "Password required." });
    try {
        const user = await findUser(req.user.userId);
        if (!user || !(await argon2.verify(user.password, password))) {
            return res.status(400).json({ success: false, message: "Password is incorrect." });
        }
        const recoveryKey = newRecoveryKey();
        await pool.execute("UPDATE user SET recovery_hash = ? WHERE id = ?", [await hashRecoveryKey(recoveryKey), user.id]);
        return res.status(200).json({ success: true, recoveryKey });
    } catch (err) {
        console.error("Error renewing recovery key:", err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
};
