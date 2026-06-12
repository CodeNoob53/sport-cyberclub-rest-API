import { Router } from 'express';
import { celebrate, Joi, Segments } from 'celebrate';
import { listTournaments, getTournament, createTournament, updateTournament, deleteTournament, addTournamentResult } from '../controllers/tournaments.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Tournaments
 */

router.get('/', listTournaments);
router.get('/:id', getTournament);

/**
 * @swagger
 * /tournaments/results:
 *   post:
 *     tags: [Tournaments]
 *     summary: Add tournament result (pr_add_tournament_result)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [participant_id, final_place, prize_earned]
 *             properties:
 *               participant_id: { type: integer }
 *               final_place: { type: integer }
 *               prize_earned: { type: number }
 *     responses:
 *       201:
 *         description: Result added
 *       422:
 *         description: Trigger validation error
 */
router.post('/results', celebrate({
  [Segments.BODY]: Joi.object({
    participant_id: Joi.number().integer().required(),
    final_place: Joi.number().integer().min(1).required(),
    prize_earned: Joi.number().min(0).required(),
  }),
}), addTournamentResult);

router.post('/', createTournament);
router.patch('/:id', updateTournament);
router.delete('/:id', deleteTournament);

export default router;
