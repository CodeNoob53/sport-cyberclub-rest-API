import { Router } from 'express';
import { listRosterMemberships, getRosterMembership, createRosterMembership, updateRosterMembership, deleteRosterMembership } from '../controllers/rosterMemberships.controller.js';

const router = Router();
router.get('/', listRosterMemberships);
router.get('/:id', getRosterMembership);
router.post('/', createRosterMembership);
router.patch('/:id', updateRosterMembership);
router.delete('/:id', deleteRosterMembership);
export default router;
