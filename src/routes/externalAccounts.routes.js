import { Router } from 'express';
import { listExternalAccounts, getExternalAccount, createExternalAccount, updateExternalAccount, deleteExternalAccount } from '../controllers/externalAccounts.controller.js';

const router = Router();
router.get('/', listExternalAccounts);
router.get('/:id', getExternalAccount);
router.post('/', createExternalAccount);
router.patch('/:id', updateExternalAccount);
router.delete('/:id', deleteExternalAccount);
export default router;
