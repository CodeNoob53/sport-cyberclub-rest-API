import { Router } from 'express';
import { listStaff, getStaff, createStaff, updateStaff, deleteStaff } from '../controllers/staff.controller.js';

const router = Router();
router.get('/', listStaff);
router.get('/:id', getStaff);
router.post('/', createStaff);
router.patch('/:id', updateStaff);
router.delete('/:id', deleteStaff);
export default router;
