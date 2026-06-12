import { Router } from 'express';
import { listTournamentParticipants, getTournamentParticipant, createTournamentParticipant, updateTournamentParticipant, deleteTournamentParticipant } from '../controllers/tournamentParticipants.controller.js';

const router = Router();
router.get('/', listTournamentParticipants);
router.get('/:id', getTournamentParticipant);
router.post('/', createTournamentParticipant);
router.patch('/:id', updateTournamentParticipant);
router.delete('/:id', deleteTournamentParticipant);
export default router;
