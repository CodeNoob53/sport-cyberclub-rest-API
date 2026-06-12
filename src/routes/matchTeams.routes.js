import { Router } from 'express';
import { listMatchTeams, getMatchTeam, createMatchTeam, updateMatchTeam, deleteMatchTeam } from '../controllers/matchTeams.controller.js';

const router = Router();
router.get('/', listMatchTeams);
router.get('/:id', getMatchTeam);
router.post('/', createMatchTeam);
router.patch('/:id', updateMatchTeam);
router.delete('/:id', deleteMatchTeam);
export default router;
