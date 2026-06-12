import { Router } from 'express';
import { getStandings, getMatchResults, getAchievements, getKda, getPlayerCards } from '../controllers/reports.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Reports
 *   description: Reports from database views
 */

/**
 * @swagger
 * /reports/standings:
 *   get:
 *     tags: [Reports]
 *     summary: Team standings (vw_team_standings)
 *     parameters:
 *       - in: query
 *         name: tournament_id
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Standings data
 */
router.get('/standings', getStandings);

/**
 * @swagger
 * /reports/match-results:
 *   get:
 *     tags: [Reports]
 *     summary: Match results (vw_match_results)
 *     responses:
 *       200:
 *         description: Match results
 */
router.get('/match-results', getMatchResults);

/**
 * @swagger
 * /reports/achievements:
 *   get:
 *     tags: [Reports]
 *     summary: Team achievements (vw_team_achievements)
 *     responses:
 *       200:
 *         description: Achievements
 */
router.get('/achievements', getAchievements);

/**
 * @swagger
 * /reports/kda:
 *   get:
 *     tags: [Reports]
 *     summary: Player KDA stats (match_players view)
 *     responses:
 *       200:
 *         description: KDA stats
 */
router.get('/kda', getKda);

/**
 * @swagger
 * /reports/player-cards:
 *   get:
 *     tags: [Reports]
 *     summary: Player cards (vw_player_cards)
 *     responses:
 *       200:
 *         description: Player cards
 */
router.get('/player-cards', getPlayerCards);

export default router;
