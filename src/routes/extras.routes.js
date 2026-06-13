import { Router } from 'express';
import {
  listTournamentResults, listAchievements, listCoachProfiles,
  listExternalPlatforms, listTrainingAttendance, listMatchMapPlayers, listMatchMapTeams,
  globalSearch,
} from '../controllers/extras.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Extras
 *   description: Read-only endpoints covering the remaining DB tables
 */

/**
 * @swagger
 * /extras/tournament-results:
 *   get:
 *     tags: [Extras]
 *     summary: Tournament results with team and tournament names
 *     parameters:
 *       - in: query
 *         name: tournament_id
 *         schema: { type: integer }
 *       - in: query
 *         name: team_id
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Results list }
 */
router.get('/tournament-results', listTournamentResults);

/**
 * @swagger
 * /extras/achievements:
 *   get:
 *     tags: [Extras]
 *     summary: Non-tournament organization achievements
 *     responses:
 *       200: { description: Achievements list }
 */
router.get('/achievements', listAchievements);

/**
 * @swagger
 * /extras/coach-profiles:
 *   get:
 *     tags: [Extras]
 *     summary: Coach profiles joined with staff
 *     responses:
 *       200: { description: Coach list }
 */
router.get('/coach-profiles', listCoachProfiles);

/**
 * @swagger
 * /extras/external-platforms:
 *   get:
 *     tags: [Extras]
 *     summary: External platforms dictionary
 *     responses:
 *       200: { description: Platforms list }
 */
router.get('/external-platforms', listExternalPlatforms);

/**
 * @swagger
 * /extras/training-attendance:
 *   get:
 *     tags: [Extras]
 *     summary: Training attendance with player names
 *     parameters:
 *       - in: query
 *         name: session_id
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Attendance list }
 */
router.get('/training-attendance', listTrainingAttendance);

/**
 * @swagger
 * /extras/match-map-players:
 *   get:
 *     tags: [Extras]
 *     summary: Per-map player statistics with nicknames and teams
 *     parameters:
 *       - in: query
 *         name: match_id
 *         schema: { type: integer }
 *       - in: query
 *         name: map_id
 *         schema: { type: integer }
 *       - in: query
 *         name: player_id
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Per-map stats }
 */
router.get('/match-map-players', listMatchMapPlayers);

/**
 * @swagger
 * /extras/match-map-teams:
 *   get:
 *     tags: [Extras]
 *     summary: Map sides (match_map_teams)
 *     responses:
 *       200: { description: Map sides }
 */
router.get('/match-map-teams', listMatchMapTeams);

/**
 * @swagger
 * /extras/search:
 *   get:
 *     tags: [Extras]
 *     summary: Global search across players, teams, tournaments
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *     responses:
 *       200: { description: Grouped search results }
 */
router.get('/search', globalSearch);

export default router;
