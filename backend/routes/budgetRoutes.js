import express from 'express';
import { isAuthenticated } from '../middlewares/auth.js';
import { getBudgets, setBudget, deleteBudget } from '../controllers/budgetController.js';

const router = express.Router();

router.use(isAuthenticated);

router.get('/', getBudgets);
router.put('/', setBudget);
router.delete('/:category', deleteBudget);

export default router;
