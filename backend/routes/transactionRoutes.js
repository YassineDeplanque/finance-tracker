import express from 'express';
import { isAuthenticated } from '../middlewares/auth.js';
import {
    getIncome, getSumIncome, getIncomeThisYear, getSumIncomeThisYear,
    getIncomeMonth, getSumIncomeMonth, getIncomeThreeMonths, getSumIncomeThreeMonths,
    insertIncome, editIncome, deleteIncome,
    getExpenses, getSumExpenses, getExpensesThisYear, getSumExpensesThisYear,
    getExpensesMonth, getSumExpensesMonth, getExpensesThreeMonths, getSumExpensesThreeMonths,
    insertExpenses, editExpenses, deleteExpenses,
} from '../controllers/transactionController.js';

const router = express.Router();

router.use(isAuthenticated);

// "/year" has always returned every transaction: kept as is for compatibility.
// "/thisyear" is the current calendar year only.
router.get('/income/year', getIncome)
router.get('/income/sum/year', getSumIncome)
router.get('/income/thisyear', getIncomeThisYear)
router.get('/income/sum/thisyear', getSumIncomeThisYear)
router.get('/income/month', getIncomeMonth)
router.get('/income/sum/month', getSumIncomeMonth)
router.get('/income/three', getIncomeThreeMonths)
router.get('/income/sum/three', getSumIncomeThreeMonths)
router.get('/expenses/year', getExpenses)
router.get('/expenses/sum/year', getSumExpenses)
router.get('/expenses/thisyear', getExpensesThisYear)
router.get('/expenses/sum/thisyear', getSumExpensesThisYear)
router.get('/expenses/month', getExpensesMonth)
router.get('/expenses/sum/month', getSumExpensesMonth)
router.get('/expenses/three', getExpensesThreeMonths)
router.get('/expenses/sum/three', getSumExpensesThreeMonths)
router.post('/income', insertIncome)
router.post('/expenses', insertExpenses)
router.delete('/income/:id', deleteIncome)
router.delete('/expenses/:id', deleteExpenses)
router.put('/income/:id', editIncome)
router.put('/expenses/:id', editExpenses)

export default router;
