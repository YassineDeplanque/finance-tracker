import express from 'express';
import { isAuthenticated } from '../middlewares/auth.js';
import { previewImport, importRows } from '../controllers/importController.js';

const router = express.Router();

router.use(isAuthenticated);
// bank statements can hold a couple of thousand lines
router.use(express.json({ limit: '2mb' }));

router.post('/preview', previewImport);
router.post('/', importRows);

export default router;
