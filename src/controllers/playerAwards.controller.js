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
    const { player_id, participant_id, match_id, map_id, award_type, award_scope, metric_value, awarded_at, notes, source, external_url, is_official } = req.body;
    const data = {
      player_id: Number(player_id),
      award_type,
      award_scope: award_scope || 'tournament',
      awarded_at: awarded_at ? new Date(awarded_at) : new Date(),
      ...(participant_id && { participant_id: Number(participant_id) }),
      ...(match_id && { match_id: Number(match_id) }),
      ...(map_id && { map_id: Number(map_id) }),
      ...(metric_value !== undefined && metric_value !== '' && { metric_value: Number(metric_value) }),
      ...(notes && { notes }),
      ...(source && { source }),
      ...(external_url && { external_url }),
      ...(is_official !== undefined && { is_official: Boolean(is_official) }),
    };
    const item = await prisma.player_awards.create({ data });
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
