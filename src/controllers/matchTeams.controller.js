import prisma from '../../db.js';

const INCLUDE = {
  tournament_participants: {
    include: { teams: { select: { name: true, team_id: true } } },
  },
};

export async function listMatchTeams(req, res, next) {
  try {
    const { page = 1, limit = 20, match_id } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (match_id) where.match_id = Number(match_id);
    const [data, total] = await Promise.all([
      prisma.match_teams.findMany({ where, skip, take: Number(limit), include: INCLUDE }),
      prisma.match_teams.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getMatchTeam(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.match_teams.findFirst({ where: { match_team_id: id, deleted_at: null }, include: INCLUDE });
    if (!item) return res.status(404).json({ error: 'Match team not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createMatchTeam(req, res, next) {
  try {
    const item = await prisma.match_teams.create({ data: req.body, include: INCLUDE });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateMatchTeam(req, res, next) {
  try {
    const id = Number(req.params.id);

    // Будуємо data явно — spread req.body ненадійний для nullable enum у Prisma
    const data = { updated_at: new Date() };
    if ('score' in req.body) data.score = Number(req.body.score);
    if ('result' in req.body) {
      // null / '' / undefined → NULL в БД; інакше — значення enum
      const r = req.body.result;
      data.result = (r === null || r === '' || r === undefined) ? null : r;
    }

    const { count } = await prisma.match_teams.updateMany({
      where: { match_team_id: id, deleted_at: null },
      data,
    });
    if (!count) return res.status(404).json({ error: 'Match team not found' });
    const item = await prisma.match_teams.findUnique({ where: { match_team_id: id }, include: INCLUDE });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteMatchTeam(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { count } = await prisma.match_teams.updateMany({
      where: { match_team_id: id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    if (!count) return res.status(404).json({ error: 'Match team not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}
