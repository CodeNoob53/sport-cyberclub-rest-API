import { Router } from 'express';
import { listPlayerContracts, getPlayerContract, createPlayerContract, updatePlayerContract, deletePlayerContract } from '../controllers/playerContracts.controller.js';

const router = Router();
router.get('/', listPlayerContracts);
router.get('/:id', getPlayerContract);
router.post('/', createPlayerContract);
router.patch('/:id', updatePlayerContract);
router.delete('/:id', deletePlayerContract);
export default router;
