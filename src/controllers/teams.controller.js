import prisma from '../../db.js';

export async function listTeams(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'created_at', order = 'desc', name, status, discipline_id } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (name) where.name = { contains: name };
    if (status) where.status = status;
    if (discipline_id) where.discipline_id = Number(discipline_id);
    const [data, total] = await Promise.all([
      prisma.teams.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order }, include: { disciplines: true, organizations: true } }),
      prisma.teams.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getTeam(req, res, next) {
  try {
    const id = Number(req.params.id);
    const team = await prisma.teams.findFirst({ where: { team_id: id, deleted_at: null }, include: { disciplines: true, organizations: true } });
    if (!team) return res.status(404).json({ error: 'Team not found' });
    res.json(team);
  } catch (err) { next(err); }
}

export async function createTeam(req, res, next) {
  try {
    const team = await prisma.teams.create({ data: req.body });
    res.status(201).json(team);
  } catch (err) { next(err); }
}

export async function updateTeam(req, res, next) {
  try {
    const id = Number(req.params.id);
    const team = await prisma.teams.update({
      where: { team_id: id, deleted_at: null },
      data: { ...req.body, updated_at: new Date() },
    });
    res.json(team);
  } catch (err) { next(err); }
}

export async function deleteTeam(req, res, next) {
  try {
    await prisma.teams.update({ where: { team_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}

export async function getTeamRoster(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await prisma.$queryRawUnsafe('CALL pr_team_roster(?)', id);
    const raw = Array.isArray(rows?.[0]) ? rows[0] : rows;
    const mapped = (raw || [])
      .filter(r => r && (r.player_id != null || r.f0 != null))
      .map(r => ({
        player_id:     r.player_id     ?? r.f0,
        full_name:     r.full_name     ?? r.f1,
        nickname:      r.nickname      ?? r.f2,
        role:          r.role          ?? r.f3,
        roster_status: r.roster_status ?? r.f4,
        rating:        r.rating        ?? r.f5,
      }));
    res.json(mapped);
  } catch (err) { next(err); }
}

export async function getTeamStats(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await prisma.$queryRawUnsafe('CALL pr_team_statistics(?)', id);
    const raw = Array.isArray(rows?.[0]) ? rows[0] : rows;
    const obj = Array.isArray(raw) ? raw[0] ?? null : raw;
    if (!obj) return res.json(null);
    const mapped = {
      team_id:        obj.team_id        ?? obj.f0,
      team_name:      obj.team_name      ?? obj.f1,
      matches_played: obj.matches_played ?? obj.f2,
      wins:           obj.wins           ?? obj.f3,
      losses:         obj.losses         ?? obj.f4,
    };
    res.json(mapped);
  } catch (err) { next(err); }
}
