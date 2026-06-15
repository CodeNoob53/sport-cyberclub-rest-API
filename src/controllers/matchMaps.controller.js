import prisma from '../../db.js';

export async function listMatchMaps(req, res, next) {
  try {
    const { page = 1, limit = 20, match_id } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (match_id) where.match_id = Number(match_id);
    const [data, total] = await Promise.all([
      prisma.match_maps.findMany({ where, skip, take: Number(limit), orderBy: { map_order: 'asc' } }),
      prisma.match_maps.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getMatchMap(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.match_maps.findFirst({ where: { map_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Match map not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createMatchMap(req, res, next) {
  try {
    const item = await prisma.match_maps.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateMatchMap(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { count } = await prisma.match_maps.updateMany({
      where: { map_id: id, deleted_at: null },
      data: { ...req.body, updated_at: new Date() },
    });
    if (!count) return res.status(404).json({ error: 'Match map not found' });
    const item = await prisma.match_maps.findUnique({ where: { map_id: id } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteMatchMap(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { count } = await prisma.match_maps.updateMany({
      where: { map_id: id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    if (!count) return res.status(404).json({ error: 'Match map not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}
