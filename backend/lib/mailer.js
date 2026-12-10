import { pool } from "../config/db.js";

// Emails through Brevo's HTTP API (free plan: 300 emails a day).
// Needs BREVO_API_KEY and MAIL_FROM (a sender address verified in Brevo).
export const mailConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);

export async function sendMail({ to, subject, html, text }) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
            accept: "application/json",
        },
        body: JSON.stringify({
            sender: { name: process.env.MAIL_FROM_NAME || "BlueTrack", email: process.env.MAIL_FROM },
            to: [{ email: to }],
            subject,
            htmlContent: html,
            textContent: text,
        }),
    });
    if (!res.ok) {
        throw new Error(`Brevo answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    await markSent().catch((err) => console.error("Couldn't record the email date:", err.message));
}

// Brevo turns off an API key after 90 days without use. The server records
// each email sent and, when none went out for KEEPALIVE_DAYS, sends a short
// check to the sender address itself (never to users).
const KEEPALIVE_DAYS = 60;

const markSent = () =>
    pool.query(
        `INSERT INTO app_state (name, updated_at) VALUES ('brevo_last_sent', UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE updated_at = UTC_TIMESTAMP()`
    );

export async function keepBrevoKeyAlive() {
    if (!mailConfigured()) return false;
    const [rows] = await pool.query(
        `SELECT 1 FROM app_state
         WHERE name = 'brevo_last_sent' AND updated_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${KEEPALIVE_DAYS} DAY)`
    );
    if (rows.length) return false;

    await sendMail({
        to: process.env.MAIL_FROM,
        subject: "BlueTrack: email sending still works",
        text: `This automatic check is sent when BlueTrack has sent no email for ${KEEPALIVE_DAYS} days, so the Brevo API key stays active (Brevo turns keys off after 90 days without use).\n\nNothing to do. If these checks stop arriving, password reset emails have stopped working too: look at the API server logs and the BREVO_API_KEY setting.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:480px;color:#0f172a">
  <p>This automatic check is sent when BlueTrack has sent no email for ${KEEPALIVE_DAYS} days, so the Brevo API key stays active (Brevo turns keys off after 90 days without use).</p>
  <p style="color:#64748b;font-size:14px">Nothing to do. If these checks stop arriving, password reset emails have stopped working too: look at the API server logs and the <code>BREVO_API_KEY</code> setting.</p>
</div>`,
    });
    return true;
}

// Checks now, then every 6 hours (the server is kept awake by the uptime monitor).
export function startMailKeepAlive() {
    const run = () =>
        keepBrevoKeyAlive()
            .then((sent) => sent && console.log("Brevo keep-alive email sent"))
            .catch((err) => console.error("Brevo keep-alive failed:", err.message));
    run();
    return setInterval(run, 6 * 60 * 60 * 1000);
}

// Address of the web app, for links in emails (CLIENT_URL may list several).
export const appUrl = () =>
    (process.env.APP_URL || String(process.env.CLIENT_URL || "").split(",")[0]).trim().replace(/\/+$/, "");
