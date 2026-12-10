import express from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { isAuthenticated } from '../middlewares/auth.js';
import { insertUser, login, logout, getMe, updateMe, changePassword, deleteMe } from '../controllers/userController.js';

const router = express.Router();

// The visitor's own address. On Render, requests pass through Cloudflare, so
// req.ip is the Cloudflare server's address, shared by many visitors; Cloudflare
// puts the real one in CF-Connecting-IP (and replaces any value a client sends).
const clientIp = (req) => req.get('cf-connecting-ip') || req.ip;

// Slows down password guessing: 10 failed attempts per 15 minutes per visitor.
const authLimiter = rateLimit({
    keyGenerator: (req) => ipKeyGenerator(clientIp(req)),
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { success: false, message: "Too many attempts. Please try again in a few minutes." },
});

router.post('/', authLimiter, insertUser);
router.post('/login', authLimiter, login);
router.post('/logout', logout);

router.get('/me', isAuthenticated, getMe);
router.put('/me', isAuthenticated, updateMe);
router.put('/me/password', isAuthenticated, authLimiter, changePassword);
router.delete('/me', isAuthenticated, authLimiter, deleteMe);

export default router;
