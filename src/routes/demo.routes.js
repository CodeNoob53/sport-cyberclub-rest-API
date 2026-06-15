import { Router } from 'express';
import { getPoolForRole } from '../middleware/dbForRole.js';

const router = Router();

// Таблиці, які тестуємо для кожної ролі (SELECT)
const TESTS = [
  { key: 'teams',             label: 'teams',             sql: 'SELECT team_id FROM teams LIMIT 1' },
  { key: 'players',           label: 'players',           sql: 'SELECT player_id FROM players LIMIT 1' },
  { key: 'player_contracts',  label: 'player_contracts',  sql: 'SELECT contract_id FROM player_contracts LIMIT 1' },
  { key: 'sponsors',          label: 'sponsors',          sql: 'SELECT sponsor_id FROM sponsors LIMIT 1' },
  { key: 'training_sessions', label: 'training_sessions', sql: 'SELECT session_id FROM training_sessions LIMIT 1' },
];

/**
 * @swagger
 * /api/demo/role-check:
 *   get:
 *     tags: [Demo]
 *     summary: Demonstrate MySQL role-based access control
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, team_manager, coach, analyst, sponsor_manager, player, viewer]
 *         description: MySQL role to test
 *     responses:
 *       200:
 *         description: Per-table access results for this role
 *       400:
 *         description: Unknown role or missing credentials in .env
 */
router.get('/role-check', async (req, res, next) => {
  const role = req.query.role || 'viewer';
  const pool = getPoolForRole(role);

  if (!pool) {
    return res.status(400).json({
      error: `Unknown role or no credentials configured for: ${role}. Check ROLE_*_PASS in .env`,
    });
  }

  // Запускаємо всі тести паралельно
  const results = await Promise.all(
    TESTS.map(async (t) => {
      try {
        await pool.query(t.sql);
        return { table: t.label, access: true };
      } catch (err) {
        const denied =
          err.code === 'ER_TABLEACCESS_DENIED_ERROR' ||
          err.code === 'ER_COLUMNACCESS_DENIED_ERROR' ||
          err.code === 'ER_ACCESS_DENIED_ERROR';
        return { table: t.label, access: false, code: err.code, denied };
      }
    })
  );

  res.json({ role, results });
});

export default router;
