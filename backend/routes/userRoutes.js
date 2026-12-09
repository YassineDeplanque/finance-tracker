import express from 'express';
import rateLimit from 'express-rate-limit';
import { isAuthenticated } from '../middlewares/auth.js';
import { insertUser, login, logout, getMe, updateMe, changePassword, deleteMe } from '../controllers/userController.js';

const router = express.Router();

// Slows down password guessing: 10 failed attempts per 15 minutes per IP.
const authLimiter = rateLimit({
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
