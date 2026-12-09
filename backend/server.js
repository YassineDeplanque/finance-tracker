import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import session from 'express-session';
import transactionRoutes from './routes/transactionRoutes.js';
import userRoutes from './routes/userRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import recurringRoutes from './routes/recurringRoutes.js';
import { startRecurringScheduler } from './lib/recurring.js';

dotenv.config();

const port = process.env.PORT;

const app = express();

app.set("trust proxy", 1);

app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true
}));

app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        time: new Date().toISOString()
    });
});

app.use(session({
    secret: process.env.SESSION_SECRET || "dev-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: true,
        httpOnly: true,
        sameSite: "none",
        maxAge: 1000 * 60 * 60 * 24
    }
}));

app.use('/transaction', transactionRoutes);
app.use('/user', userRoutes);
app.use('/budget', budgetRoutes);
app.use('/recurring', recurringRoutes);

app.listen(port, () => {
    console.log("Server running on port ", port);
    // Adds subscriptions, rent, salary... on their due date
    startRecurringScheduler();
});