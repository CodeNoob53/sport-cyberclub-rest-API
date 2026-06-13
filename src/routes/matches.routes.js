import { Router } from 'express';
import { listMatches, getMatch, createMatch, updateMatch, deleteMatch , getMatchDetails } from '../controllers/matches.controller.js';

const router = Router();

/** @swagger
 * tags:
 *   name: Matches
 */

router.get('/', listMatches);
/**
 * @swagger
 * /matches/{id}/details:
 *   get:
 *     tags: [Matches]
 *     summary: Full match card (sides, maps, per-map player stats)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Match details }
 *       404: { description: Not found }
 */
router.get('/:id/details', getMatchDetails);
router.get('/:id', getMatch);
router.post('/', createMatch);
router.patch('/:id', updateMatch);
router.delete('/:id', deleteMatch);

export default router;
