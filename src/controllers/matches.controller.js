import prisma from '../../db.js';

export async function listMatches(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'match_date', order = 'desc', tournament_id, status, date_from, date_to } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (tournament_id) where.tournament_id = Number(tournament_id);
    if (status) where.status = status;
    if (date_from || date_to) {
      where.match_date = {};
      if (date_from) where.match_date.gte = new Date(date_from);
      if (date_to) where.match_date.lte = new Date(date_to);
    }
    const [data, total] = await Promise.all([
      prisma.matches.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order }, include: { tournaments: { select: { name: true } } } }),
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
    const { count } = await prisma.matches.updateMany({
      where: { match_id: id, deleted_at: null },
      data: { ...req.body, updated_at: new Date() },
    });
    if (!count) return res.status(404).json({ error: 'Match not found' });
    const item = await prisma.matches.findUnique({ where: { match_id: id } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteMatch(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { count } = await prisma.matches.updateMany({
      where: { match_id: id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    if (!count) return res.status(404).json({ error: 'Match not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}

// Повна картка матчу: сторони з назвами, карти з переможцями, посортова статистика
export async function getMatchDetails(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [match] = await prisma.$queryRaw`
      SELECT m.match_id, m.tournament_id, tn.name AS tournament, m.stage, m.match_date, m.best_of, m.status
      FROM matches m JOIN tournaments tn ON m.tournament_id = tn.tournament_id
      WHERE m.match_id = ${id} AND m.deleted_at IS NULL`;
    if (!match) return res.status(404).json({ error: 'Match not found' });

    const sides = await prisma.$queryRaw`
      SELECT mt.match_team_id, tp.team_id, t.name AS team, mt.score, mt.result
      FROM match_teams mt
      JOIN tournament_participants tp ON mt.participant_id = tp.participant_id
      JOIN teams t ON tp.team_id = t.team_id
      WHERE mt.match_id = ${id} AND mt.deleted_at IS NULL`;

    const maps = await prisma.$queryRaw`
      SELECT mm.map_id, mm.map_order, mm.map_name, mm.score_a, mm.score_b, tw.name AS winner
      FROM match_maps mm
      LEFT JOIN match_teams mtw ON mm.winner_match_team_id = mtw.match_team_id
      LEFT JOIN tournament_participants tpw ON mtw.participant_id = tpw.participant_id
      LEFT JOIN teams tw ON tpw.team_id = tw.team_id
      WHERE mm.match_id = ${id} AND mm.deleted_at IS NULL
      ORDER BY mm.map_order`;

    const playerStats = await prisma.$queryRaw`
      SELECT mm.map_order, p.nickname, t.name AS team,
             mmp.kills, mmp.deaths, mmp.assists, mmp.rating
      FROM match_map_players mmp
      JOIN match_maps mm ON mmp.map_id = mm.map_id
      JOIN players p ON mmp.player_id = p.player_id
      JOIN match_teams mt ON mmp.match_team_id = mt.match_team_id
      JOIN tournament_participants tp ON mt.participant_id = tp.participant_id
      JOIN teams t ON tp.team_id = t.team_id
      WHERE mm.match_id = ${id} AND mmp.deleted_at IS NULL
      ORDER BY mm.map_order, t.name, mmp.kills DESC`;

    res.json({ match, sides, maps, playerStats });
  } catch (err) { next(err); }
}
