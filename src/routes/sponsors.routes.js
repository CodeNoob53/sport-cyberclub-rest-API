import { Router } from 'express';
import { listSponsors, getSponsor, createSponsor, updateSponsor, deleteSponsor } from '../controllers/sponsors.controller.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Sponsors
 *   description: Sponsor management (restricted for coach role — demonstrates §4 RBAC)
 */

router.get('/', listSponsors);
router.get('/:id', getSponsor);
router.post('/', createSponsor);
router.patch('/:id', updateSponsor);
router.delete('/:id', deleteSponsor);
export default router;
