import { Router } from 'express';
import { listPlayerAwards, getPlayerAward, createPlayerAward, updatePlayerAward, deletePlayerAward } from '../controllers/playerAwards.controller.js';

const router = Router();
router.get('/', listPlayerAwards);
router.get('/:id', getPlayerAward);
router.post('/', createPlayerAward);
router.patch('/:id', updatePlayerAward);
router.delete('/:id', deletePlayerAward);
export default router;
