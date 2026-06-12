import { Router } from 'express';
import { listEquipment, getEquipment, createEquipment, updateEquipment, deleteEquipment } from '../controllers/equipment.controller.js';

const router = Router();
router.get('/', listEquipment);
router.get('/:id', getEquipment);
router.post('/', createEquipment);
router.patch('/:id', updateEquipment);
router.delete('/:id', deleteEquipment);
export default router;
