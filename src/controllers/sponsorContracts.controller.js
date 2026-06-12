import prisma from '../../db.js';

export async function listSponsorContracts(req, res, next) {
  try {
    const { page = 1, limit = 20, sponsor_id, team_id, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (sponsor_id) where.sponsor_id = Number(sponsor_id);
    if (team_id) where.team_id = Number(team_id);
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      prisma.sponsor_contracts.findMany({ where, skip, take: Number(limit), orderBy: { start_date: 'desc' } }),
      prisma.sponsor_contracts.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getSponsorContract(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.sponsor_contracts.findFirst({ where: { contract_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Sponsor contract not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createSponsorContract(req, res, next) {
  try {
    const item = await prisma.sponsor_contracts.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateSponsorContract(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.sponsor_contracts.update({ where: { contract_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteSponsorContract(req, res, next) {
  try {
    await prisma.sponsor_contracts.update({ where: { contract_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
