import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import transactionRoutes from './routes/transactionRoutes.js';
import userRoutes from './routes/userRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import recurringRoutes from './routes/recurringRoutes.js';
import importRoutes from './routes/importRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import { startRecurringScheduler } from './lib/recurring.js';
import { runMigrations } from './lib/migrate.js';
import { startMailKeepAlive } from './lib/mailer.js';

dotenv.config();

// Without it anyone could sign their own sign-in tokens
if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing: set a long random value (e.g. openssl rand -hex 32).");
    process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
    console.warn("JWT_SECRET is short: use at least 32 random characters (e.g. openssl rand -hex 32).");
}

const port = process.env.PORT;

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

// The API only answers JSON: forbid browsers from sniffing, framing or caching it
app.use((req, res, next) => {
    res.set({
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-store",
    });
    next();
});

app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true
}));

// 100 kb bodies, except bank imports which parse their own (bigger) body
const jsonBody = express.json();
app.use((req, res, next) => (req.path.startsWith('/import') ? next() : jsonBody(req, res, next)));

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        time: new Date().toISOString()
    });
});

app.use('/transaction', transactionRoutes);
app.use('/user', userRoutes);
app.use('/budget', budgetRoutes);
app.use('/recurring', recurringRoutes);
app.use('/import', importRoutes);
app.use('/goal', goalRoutes);

app.listen(port, async () => {
    console.log("Server running on port ", port);
    // Bring the database up to date (new tables and columns) before anything uses them
    try {
        const applied = await runMigrations();
        if (applied.length) console.log("Database migrations applied:", applied.join(", "));
    } catch (err) {
        console.error("Database migrations failed:", err.message);
    }
    // Adds subscriptions, rent, salary... on their due date
    startRecurringScheduler();
    startMailKeepAlive();
});