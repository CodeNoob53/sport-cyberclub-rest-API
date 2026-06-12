import prisma from '../../db.js';

export async function listMatches(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'match_date', order = 'desc', tournament_id, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (tournament_id) where.tournament_id = Number(tournament_id);
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      prisma.matches.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order } }),
      prisma.matches.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getMatch(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.matches.findFirst({ where: { match_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Match not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createMatch(req, res, next) {
  try {
    const item = await prisma.matches.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateMatch(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.matches.update({ where: { match_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteMatch(req, res, next) {
  try {
    await prisma.matches.update({ where: { match_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
