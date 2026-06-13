import prisma from '../../db.js';

export async function listRosterMemberships(req, res, next) {
  try {
    const { page = 1, limit = 20, player_id, team_id, roster_status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (player_id) where.player_id = Number(player_id);
    if (team_id) where.team_id = Number(team_id);
    if (roster_status) where.roster_status = roster_status;
    const [data, total] = await Promise.all([
      prisma.roster_memberships.findMany({ where, skip, take: Number(limit), orderBy: { start_date: 'desc' } }),
      prisma.roster_memberships.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getRosterMembership(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.roster_memberships.findFirst({ where: { membership_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Membership not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createRosterMembership(req, res, next) {
  try {
    const { player_id, team_id, roster_status, start_date, end_date } = req.body;
    const data = {
      player_id: Number(player_id),
      team_id: Number(team_id),
      ...(roster_status && { roster_status }),
      ...(start_date && { start_date: new Date(start_date) }),
      ...(end_date && { end_date: new Date(end_date) }),
    };
    const item = await prisma.roster_memberships.create({ data });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateRosterMembership(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { team_id, roster_status, start_date, end_date } = req.body;
    const data = {
      updated_at: new Date(),
      ...(team_id && { team_id: Number(team_id) }),
      ...(roster_status && { roster_status }),
      ...(start_date && { start_date: new Date(start_date) }),
      ...(end_date && { end_date: new Date(end_date) }),
    };
    const item = await prisma.roster_memberships.update({ where: { membership_id: id, deleted_at: null }, data });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteRosterMembership(req, res, next) {
  try {
    await prisma.roster_memberships.update({ where: { membership_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
