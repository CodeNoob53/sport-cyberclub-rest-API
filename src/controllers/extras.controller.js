import prisma from '../../db.js';

// Результати турнірів (з назвами команд і турнірів)
export async function listTournamentResults(req, res, next) {
  try {
    const { tournament_id, team_id, limit = 50 } = req.query;
    let rows = await prisma.$queryRaw`
      SELECT tr.result_id, tr.participant_id, tp.tournament_id, tn.name AS tournament,
             tp.team_id, t.name AS team, tr.final_place, tr.prize_earned
      FROM tournament_results tr
      JOIN tournament_participants tp ON tr.participant_id = tp.participant_id
      JOIN tournaments tn ON tp.tournament_id = tn.tournament_id
      JOIN teams t ON tp.team_id = t.team_id
      WHERE tr.deleted_at IS NULL
      ORDER BY tn.start_date DESC, tr.final_place ASC`;
    if (tournament_id) rows = rows.filter(r => r.tournament_id === Number(tournament_id));
    if (team_id) rows = rows.filter(r => r.team_id === Number(team_id));
    res.json({ data: rows.slice(0, Number(limit)), total: rows.length });
  } catch (err) { next(err); }
}

// Нетурнірні досягнення організацій
export async function listAchievements(req, res, next) {
  try {
    const { organization_id, limit = 50 } = req.query;
    const where = { deleted_at: null };
    if (organization_id) where.organization_id = Number(organization_id);
    const data = await prisma.achievements.findMany({
      where, take: Number(limit), orderBy: { achievement_date: 'desc' },
      include: { organizations: { select: { name: true } } },
    });
    res.json({ data, total: data.length });
  } catch (err) { next(err); }
}

// Профілі тренерів (staff + coach_profiles)
export async function listCoachProfiles(req, res, next) {
  try {
    const rows = await prisma.$queryRaw`
      SELECT cp.staff_id, s.full_name, s.position, s.hire_date, cp.specialization, cp.experience_years
      FROM coach_profiles cp
      JOIN staff s ON cp.staff_id = s.staff_id
      WHERE s.deleted_at IS NULL
      ORDER BY s.full_name`;
    res.json({ data: rows, total: rows.length });
  } catch (err) { next(err); }
}

// Зовнішні платформи
export async function listExternalPlatforms(req, res, next) {
  try {
    const data = await prisma.external_platforms.findMany({ orderBy: { name: 'asc' } });
    res.json({ data, total: data.length });
  } catch (err) { next(err); }
}

// Присутність на тренуванні
export async function listTrainingAttendance(req, res, next) {
  try {
    const { session_id, player_id } = req.query;
    let rows = await prisma.$queryRaw`
      SELECT ta.session_id, ta.player_id, p.nickname, p.full_name, ta.status,
             ts.session_date, ts.team_id
      FROM training_attendance ta
      JOIN players p ON ta.player_id = p.player_id
      JOIN training_sessions ts ON ta.session_id = ts.session_id
      ORDER BY ts.session_date DESC`;
    if (session_id) rows = rows.filter(r => r.session_id === Number(session_id));
    if (player_id) rows = rows.filter(r => r.player_id === Number(player_id));
    res.json({ data: rows, total: rows.length });
  } catch (err) { next(err); }
}

// Посортова статистика гравців (match_map_players, з нікнеймами)
export async function listMatchMapPlayers(req, res, next) {
  try {
    const { map_id, match_id, player_id, limit = 100 } = req.query;
    let rows = await prisma.$queryRaw`
      SELECT mmp.match_map_player_id, mmp.map_id, mm.match_id, mm.map_name, mm.map_order,
             mmp.match_team_id, t.name AS team, mmp.player_id, p.nickname,
             mmp.kills, mmp.deaths, mmp.assists, mmp.rating
      FROM match_map_players mmp
      JOIN match_maps mm ON mmp.map_id = mm.map_id
      JOIN players p ON mmp.player_id = p.player_id
      JOIN match_teams mt ON mmp.match_team_id = mt.match_team_id
      JOIN tournament_participants tp ON mt.participant_id = tp.participant_id
      JOIN teams t ON tp.team_id = t.team_id
      WHERE mmp.deleted_at IS NULL
      ORDER BY mm.match_id DESC, mm.map_order ASC, mmp.kills DESC`;
    if (map_id) rows = rows.filter(r => r.map_id === Number(map_id));
    if (match_id) rows = rows.filter(r => r.match_id === Number(match_id));
    if (player_id) rows = rows.filter(r => r.player_id === Number(player_id));
    res.json({ data: rows.slice(0, Number(limit)), total: rows.length });
  } catch (err) { next(err); }
}

// Глобальний пошук: гравці / команди / турніри одним запитом
export async function globalSearch(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    if (q.length < 2) return res.json({ players: [], teams: [], tournaments: [] });
    const like = '%' + q + '%';
    const [players, teams, tournaments] = await Promise.all([
      prisma.$queryRaw`
        SELECT player_id, nickname, full_name FROM players
        WHERE deleted_at IS NULL AND (nickname LIKE ${like} OR full_name LIKE ${like})
        ORDER BY nickname LIMIT 6`,
      prisma.$queryRaw`
        SELECT t.team_id, t.name, d.name AS discipline FROM teams t
        JOIN disciplines d ON t.discipline_id = d.discipline_id
        WHERE t.deleted_at IS NULL AND t.name LIKE ${like}
        ORDER BY t.name LIMIT 6`,
      prisma.$queryRaw`
        SELECT tournament_id, name, start_date FROM tournaments
        WHERE deleted_at IS NULL AND name LIKE ${like}
        ORDER BY start_date DESC LIMIT 6`,
    ]);
    res.json({ players, teams, tournaments });
  } catch (err) { next(err); }
}

// Сторони карти (match_map_teams)
export async function listMatchMapTeams(req, res, next) {
  try {
    const { map_id } = req.query;
    const where = { deleted_at: null };
    if (map_id) where.map_id = Number(map_id);
    const data = await prisma.match_map_teams.findMany({ where, take: 100 });
    res.json({ data, total: data.length });
  } catch (err) { next(err); }
}
