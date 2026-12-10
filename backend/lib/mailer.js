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
}

// Address of the web app, for links in emails (CLIENT_URL may list several).
export const appUrl = () =>
    (process.env.APP_URL || String(process.env.CLIENT_URL || "").split(",")[0]).trim().replace(/\/+$/, "");
