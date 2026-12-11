import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

export const signToken = (user) =>
    jwt.sign(
        { userId: user.id, email: user.email, sv: user.session_version || 0 },
        process.env.JWT_SECRET,
        { algorithm: "HS256", expiresIn: "1d" }
    );

export const isAuthenticated = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized. No token provided."
        });
    }

    let decoded;
    try {
        decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return res.status(401).json({ success: false, message: "Unauthorized. Invalid token." });
    }

    try {
        // The account must still exist, and the token must be newer than the
        // last password change (a reset signs out every other device).
        const [[user]] = await pool.execute("SELECT session_version FROM user WHERE id = ?", [decoded.userId]);
        if (!user || user.session_version !== (decoded.sv || 0)) {
            return res.status(401).json({ success: false, message: "Unauthorized. Invalid token." });
        }
    } catch (err) {
        console.error("Auth middleware error:", err.message);
        return res.status(500).json({ success: false, message: "Server error" });
    }

    req.user = decoded;
    next();
};
