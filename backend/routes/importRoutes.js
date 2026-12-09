import express from 'express';
import { isAuthenticated } from '../middlewares/auth.js';
import { previewImport, importRows, getRules, updateRule, deleteRule } from '../controllers/importController.js';

const router = express.Router();

router.use(isAuthenticated);
// bank statements can hold a couple of thousand lines
router.use(express.json({ limit: '2mb' }));

router.post('/preview', previewImport);
router.post('/', importRows);
router.get('/rules', getRules);
router.put('/rules/:id', updateRule);
router.delete('/rules/:id', deleteRule);

export default router;
