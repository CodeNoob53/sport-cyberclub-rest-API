import { Router } from 'express';
import { celebrate, Joi, Segments } from 'celebrate';
import { listPlayers, getPlayer, createPlayer, updatePlayer, deletePlayer } from '../controllers/players.controller.js';
import { createPlayerSchema, updatePlayerSchema, listPlayersSchema } from '../validation/players.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Players
 *   description: Player management
 */

/**
 * @swagger
 * /players:
 *   get:
 *     tags: [Players]
 *     summary: List players with pagination, filtering, sorting
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [rating, nickname, full_name, created_at] }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc] }
 *       - in: query
 *         name: nickname
 *         schema: { type: string }
 *       - in: query
 *         name: nationality
 *         schema: { type: string }
 *       - in: query
 *         name: minRating
 *         schema: { type: number }
 *     responses:
 *       200:
 *         description: Paginated player list
 */
router.get('/', celebrate({ [Segments.QUERY]: listPlayersSchema }), listPlayers);

/**
 * @swagger
 * /players/{id}:
 *   get:
 *     tags: [Players]
 *     summary: Get player card (from vw_player_cards)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Player card
 *       404:
 *         description: Not found
 */
router.get('/:id', getPlayer);

/**
 * @swagger
 * /players:
 *   post:
 *     tags: [Players]
 *     summary: Create a player
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [full_name, nickname]
 *             properties:
 *               full_name: { type: string }
 *               nickname: { type: string }
 *               dob: { type: string, format: date }
 *               nationality: { type: string }
 *               rating: { type: number }
 *               bio: { type: string }
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         description: Validation error
 *       409:
 *         description: Duplicate nickname
 */
router.post('/', celebrate({ [Segments.BODY]: createPlayerSchema }), createPlayer);

/**
 * @swagger
 * /players/{id}:
 *   patch:
 *     tags: [Players]
 *     summary: Update a player
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               full_name: { type: string }
 *               nickname: { type: string }
 *               dob: { type: string, format: date }
 *               nationality: { type: string }
 *               rating: { type: number }
 *               bio: { type: string }
 *     responses:
 *       200:
 *         description: Updated
 *       404:
 *         description: Not found
 *       422:
 *         description: Trigger validation error
 */
router.patch('/:id', celebrate({ [Segments.BODY]: updatePlayerSchema }), updatePlayer);

/**
 * @swagger
 * /players/{id}:
 *   delete:
 *     tags: [Players]
 *     summary: Soft delete a player
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204:
 *         description: Deleted
 *       404:
 *         description: Not found
 */
router.delete('/:id', deletePlayer);

export default router;
