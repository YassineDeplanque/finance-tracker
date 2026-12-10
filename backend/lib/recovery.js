import crypto from "crypto";
import argon2 from "argon2";

// Recovery key: "BT-XXXXX-XXXXX-XXXXX-XXXXX", 20 random characters from an
// alphabet without look-alikes (no 0/O, 1/I/L), about 100 bits.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export const newRecoveryKey = () => {
    const chars = Array.from({ length: 20 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
    return `BT-${chars.match(/.{5}/g).join("-")}`;
};

// What the user typed, whatever the case, spaces or dashes: "bt-abcde …" → "ABCDE…"
export const normalizeKey = (key) =>
    String(key || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^BT/, "");

export const hashRecoveryKey = (key) => argon2.hash(normalizeKey(key), { type: argon2.argon2id });

export const recoveryKeyMatches = async (hash, key) => {
    if (!hash || normalizeKey(key).length !== 20) return false;
    try {
        return await argon2.verify(hash, normalizeKey(key));
    } catch {
        return false;
    }
};

// Reset link token: random, sent by email; only its SHA-256 is stored.
export const newResetToken = () => crypto.randomBytes(32).toString("base64url");
export const hashResetToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

export const RESET_MINUTES = 30;
