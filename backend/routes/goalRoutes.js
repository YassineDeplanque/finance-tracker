import express from 'express';
import { isAuthenticated } from '../middlewares/auth.js';
import { getGoals, createGoal, updateGoal, moveGoalMoney, deleteGoal } from '../controllers/goalController.js';

const router = express.Router();

router.use(isAuthenticated);

router.get('/', getGoals);
router.post('/', createGoal);
router.put('/:id', updateGoal);
router.post('/:id/money', moveGoalMoney);
router.delete('/:id', deleteGoal);

export default router;
