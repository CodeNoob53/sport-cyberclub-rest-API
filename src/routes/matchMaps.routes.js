import { Router } from 'express';
import { listMatchMaps, getMatchMap, createMatchMap, updateMatchMap, deleteMatchMap } from '../controllers/matchMaps.controller.js';

const router = Router();
router.get('/', listMatchMaps);
router.get('/:id', getMatchMap);
router.post('/', createMatchMap);
router.patch('/:id', updateMatchMap);
router.delete('/:id', deleteMatchMap);
export default router;
