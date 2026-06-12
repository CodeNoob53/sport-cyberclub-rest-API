import { Router } from 'express';
import { listMatches, getMatch, createMatch, updateMatch, deleteMatch } from '../controllers/matches.controller.js';

const router = Router();

/** @swagger
 * tags:
 *   name: Matches
 */

router.get('/', listMatches);
router.get('/:id', getMatch);
router.post('/', createMatch);
router.patch('/:id', updateMatch);
router.delete('/:id', deleteMatch);

export default router;
