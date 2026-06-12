import prisma from '../../db.js';

export async function listPlayerAwards(req, res, next) {
  try {
    const { page = 1, limit = 20, player_id, award_type } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (player_id) where.player_id = Number(player_id);
    if (award_type) where.award_type = award_type;
    const [data, total] = await Promise.all([
      prisma.player_awards.findMany({ where, skip, take: Number(limit), orderBy: { awarded_at: 'desc' } }),
      prisma.player_awards.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getPlayerAward(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.player_awards.findFirst({ where: { award_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Award not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createPlayerAward(req, res, next) {
  try {
    const item = await prisma.player_awards.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updatePlayerAward(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.player_awards.update({ where: { award_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deletePlayerAward(req, res, next) {
  try {
    await prisma.player_awards.update({ where: { award_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
