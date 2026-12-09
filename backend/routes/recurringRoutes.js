import express from 'express';
import { isAuthenticated } from '../middlewares/auth.js';
import {
    getRecurring,
    createRecurring,
    updateRecurring,
    setRecurringActive,
    deleteRecurring,
    runRecurring,
} from '../controllers/recurringController.js';

const router = express.Router();

router.use(isAuthenticated);

router.get('/', getRecurring);
router.post('/', createRecurring);
router.post('/run', runRecurring);
router.put('/:id', updateRecurring);
router.patch('/:id/active', setRecurringActive);
router.delete('/:id', deleteRecurring);

export default router;
