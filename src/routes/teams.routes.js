import { Router } from 'express';
import { celebrate, Joi, Segments } from 'celebrate';
import { listTeams, getTeam, createTeam, updateTeam, deleteTeam, getTeamRoster, getTeamStats } from '../controllers/teams.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Teams
 *   description: Team management
 */

const createSchema = Joi.object({
  organization_id: Joi.number().integer().required(),
  discipline_id: Joi.number().integer().required(),
  name: Joi.string().max(100).required(),
  team_type: Joi.string().valid('main','academy','youth','female','opponent').optional(),
  founded_date: Joi.date().iso().optional().allow(null),
  status: Joi.string().valid('active','inactive','disbanded').optional(),
});
const updateSchema = createSchema.fork(Object.keys(createSchema.describe().keys), f => f.optional()).min(1);

/**
 * @swagger
 * /teams:
 *   get:
 *     tags: [Teams]
 *     summary: List teams
 *     responses:
 *       200:
 *         description: Paginated teams list
 */
router.get('/', listTeams);

/**
 * @swagger
 * /teams/{id}:
 *   get:
 *     tags: [Teams]
 *     summary: Get team by id
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Team object
 *       404:
 *         description: Not found
 */
router.get('/:id', getTeam);

/**
 * @swagger
 * /teams/{id}/roster:
 *   get:
 *     tags: [Teams]
 *     summary: Get team roster (pr_team_roster procedure)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Roster data
 */
router.get('/:id/roster', getTeamRoster);

/**
 * @swagger
 * /teams/{id}/stats:
 *   get:
 *     tags: [Teams]
 *     summary: Get team statistics (pr_team_statistics procedure)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Statistics data
 */
router.get('/:id/stats', getTeamStats);

/**
 * @swagger
 * /teams:
 *   post:
 *     tags: [Teams]
 *     summary: Create a team
 *     responses:
 *       201:
 *         description: Created
 */
router.post('/', celebrate({ [Segments.BODY]: createSchema }), createTeam);

/**
 * @swagger
 * /teams/{id}:
 *   patch:
 *     tags: [Teams]
 *     summary: Update a team
 *     responses:
 *       200:
 *         description: Updated
 */
router.patch('/:id', celebrate({ [Segments.BODY]: updateSchema }), updateTeam);

/**
 * @swagger
 * /teams/{id}:
 *   delete:
 *     tags: [Teams]
 *     summary: Soft delete a team
 *     responses:
 *       204:
 *         description: Deleted
 */
router.delete('/:id', deleteTeam);

export default router;
