import { Router } from 'express';
import { listSponsorContracts, getSponsorContract, createSponsorContract, updateSponsorContract, deleteSponsorContract } from '../controllers/sponsorContracts.controller.js';

const router = Router();
router.get('/', listSponsorContracts);
router.get('/:id', getSponsorContract);
router.post('/', createSponsorContract);
router.patch('/:id', updateSponsorContract);
router.delete('/:id', deleteSponsorContract);
export default router;
