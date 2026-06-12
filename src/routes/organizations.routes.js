import { Router } from 'express';
import { listOrganizations, getOrganization, createOrganization, updateOrganization, deleteOrganization } from '../controllers/organizations.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Organizations
 */

/** @swagger
 * /organizations:
 *   get:
 *     tags: [Organizations]
 *     summary: List organizations
 *     responses:
 *       200:
 *         description: OK
 */
router.get('/', listOrganizations);
router.get('/:id', getOrganization);
router.post('/', createOrganization);
router.patch('/:id', updateOrganization);
router.delete('/:id', deleteOrganization);

export default router;
