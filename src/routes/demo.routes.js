import { Router } from 'express';
import { getPoolForRole } from '../middleware/dbForRole.js';

const router = Router();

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
 *         description: Query succeeded for this role
 *       403:
 *         description: Access denied by MySQL GRANT
 *       400:
 *         description: Unknown role or missing credentials
 */
router.get('/role-check', async (req, res, next) => {
  const role = req.query.role || 'viewer';
  const pool = getPoolForRole(role);
  if (!pool) {
    return res.status(400).json({ error: `Unknown role or no credentials configured for: ${role}` });
  }
  try {
    const [rows] = await pool.query('SELECT sponsor_id, company_name FROM sponsors LIMIT 3');
    res.json({ role, access: true, sample: rows });
  } catch (err) {
    if (err.code === 'ER_TABLEACCESS_DENIED_ERROR' || err.code === 'ER_COLUMNACCESS_DENIED_ERROR') {
      return res.status(403).json({ role, access: false, error: 'Access denied by MySQL GRANT' });
    }
    next(err);
  }
});

export default router;
