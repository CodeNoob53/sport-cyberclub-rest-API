import { Router } from 'express';
import { listDisciplines, getDiscipline, createDiscipline, updateDiscipline, deleteDiscipline, getTopPlayersByDiscipline } from '../controllers/disciplines.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Disciplines
 */

router.get('/', listDisciplines);
router.get('/:id', getDiscipline);
/**
 * @swagger
 * /disciplines/{id}/top-players:
 *   get:
 *     tags: [Disciplines]
 *     summary: Top players by discipline (pr_top_players_by_discipline)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Top players list
 */
router.get('/:id/top-players', getTopPlayersByDiscipline);
router.post('/', createDiscipline);
router.patch('/:id', updateDiscipline);
router.delete('/:id', deleteDiscipline);

export default router;
