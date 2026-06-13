import prisma from '../../db.js';

export async function listPlayerContracts(req, res, next) {
  try {
    const { page = 1, limit = 20, player_id, team_id, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (player_id) where.player_id = Number(player_id);
    if (team_id) where.team_id = Number(team_id);
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      prisma.player_contracts.findMany({ where, skip, take: Number(limit), orderBy: { start_date: 'desc' } }),
      prisma.player_contracts.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getPlayerContract(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.player_contracts.findFirst({ where: { contract_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Contract not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createPlayerContract(req, res, next) {
  try {
    const { player_id, team_id, role, salary, status, start_date, end_date } = req.body;
    const data = {
      player_id: Number(player_id),
      team_id: Number(team_id),
      role: role || 'Rifler',
      salary: Number(salary) || 1,
      ...(status && { status }),
      start_date: new Date(start_date),
      ...(end_date && { end_date: new Date(end_date) }),
    };
    const item = await prisma.player_contracts.create({ data });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updatePlayerContract(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { team_id, role, salary, status, start_date, end_date } = req.body;
    const data = {
      updated_at: new Date(),
      ...(team_id && { team_id: Number(team_id) }),
      ...(role && { role }),
      ...(salary !== undefined && { salary: Number(salary) }),
      ...(status && { status }),
      ...(start_date && { start_date: new Date(start_date) }),
      ...(end_date && { end_date: new Date(end_date) }),
    };
    const item = await prisma.player_contracts.update({ where: { contract_id: id, deleted_at: null }, data });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deletePlayerContract(req, res, next) {
  try {
    await prisma.player_contracts.update({ where: { contract_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
