import { Prisma } from '@prisma/client';
import prisma from '../../db.js';

export async function getStandings(req, res, next) {
  try {
    const { team_id, discipline_id } = req.query;
    let rows;
    if (team_id) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_standings WHERE team_id = ${Number(team_id)}`;
    } else if (discipline_id) {
      // vw_team_standings вже має JOIN з disciplines, тому фільтруємо через teams
      rows = await prisma.$queryRaw`
        SELECT vs.* FROM vw_team_standings vs
        JOIN teams t ON vs.team_id = t.team_id
        WHERE t.discipline_id = ${Number(discipline_id)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_standings`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getMatchResults(req, res, next) {
  try {
    const { tournament, date_from, date_to, discipline_id, limit = 50 } = req.query;
    const conds = [];
    if (tournament)    conds.push(Prisma.sql`vr.tournament LIKE ${'%' + tournament + '%'}`);
    if (date_from)     conds.push(Prisma.sql`vr.match_date >= ${new Date(date_from)}`);
    if (date_to)       conds.push(Prisma.sql`vr.match_date <= ${new Date(date_to + 'T23:59:59')}`);
    if (discipline_id) conds.push(Prisma.sql`tn.discipline_id = ${Number(discipline_id)}`);
    const whereSql = conds.length ? Prisma.sql`WHERE ${Prisma.join(conds, ' AND ')}` : Prisma.empty;
    // Приєднуємо tournaments для фільтрації по discipline_id
    const rows = await prisma.$queryRaw`
      SELECT vr.*, d.name AS discipline
      FROM vw_match_results vr
      JOIN matches m   ON vr.match_id = m.match_id
      JOIN tournaments tn ON m.tournament_id = tn.tournament_id
      JOIN disciplines d  ON tn.discipline_id = d.discipline_id
      ${whereSql}
      ORDER BY vr.match_date DESC LIMIT ${Number(limit)}`;
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getAchievements(req, res, next) {
  try {
    const { team_id } = req.query;
    let rows;
    if (team_id) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_achievements WHERE team_id = ${Number(team_id)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_achievements`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getKda(req, res, next) {
  try {
    const { player_id, discipline_id, limit = 50 } = req.query;
    // Агрегат по гравцю: нік, команда, гра + сумарні K/D/A та KDA
    let rows;
    if (player_id) {
      rows = await prisma.$queryRaw`
        SELECT p.player_id, p.nickname, t.name AS team, d.name AS discipline,
               SUM(mp.kills) AS kills, SUM(mp.deaths) AS deaths, SUM(mp.assists) AS assists,
               ROUND((SUM(mp.kills)+SUM(mp.assists))/NULLIF(SUM(mp.deaths),0),2) AS kda,
               ROUND(AVG(mp.rating_in_match),2) AS rating
        FROM match_players mp
        JOIN match_teams mt ON mp.match_team_id = mt.match_team_id
        JOIN tournament_participants tp ON mt.participant_id = tp.participant_id
        JOIN teams t ON tp.team_id = t.team_id
        JOIN disciplines d ON t.discipline_id = d.discipline_id
        JOIN players p ON mp.player_id = p.player_id
        WHERE p.player_id = ${Number(player_id)}
        GROUP BY p.player_id, p.nickname, t.name, d.name
        ORDER BY kda DESC LIMIT ${Number(limit)}`;
    } else if (discipline_id) {
      rows = await prisma.$queryRaw`
        SELECT p.player_id, p.nickname, t.name AS team, d.name AS discipline,
               SUM(mp.kills) AS kills, SUM(mp.deaths) AS deaths, SUM(mp.assists) AS assists,
               ROUND((SUM(mp.kills)+SUM(mp.assists))/NULLIF(SUM(mp.deaths),0),2) AS kda,
               ROUND(AVG(mp.rating_in_match),2) AS rating
        FROM match_players mp
        JOIN match_teams mt ON mp.match_team_id = mt.match_team_id
        JOIN tournament_participants tp ON mt.participant_id = tp.participant_id
        JOIN teams t ON tp.team_id = t.team_id
        JOIN disciplines d ON t.discipline_id = d.discipline_id
        JOIN players p ON mp.player_id = p.player_id
        WHERE d.discipline_id = ${Number(discipline_id)}
        GROUP BY p.player_id, p.nickname, t.name, d.name
        ORDER BY kda DESC LIMIT ${Number(limit)}`;
    } else {
      rows = await prisma.$queryRaw`
        SELECT p.player_id, p.nickname, t.name AS team, d.name AS discipline,
               SUM(mp.kills) AS kills, SUM(mp.deaths) AS deaths, SUM(mp.assists) AS assists,
               ROUND((SUM(mp.kills)+SUM(mp.assists))/NULLIF(SUM(mp.deaths),0),2) AS kda,
               ROUND(AVG(mp.rating_in_match),2) AS rating
        FROM match_players mp
        JOIN match_teams mt ON mp.match_team_id = mt.match_team_id
        JOIN tournament_participants tp ON mt.participant_id = tp.participant_id
        JOIN teams t ON tp.team_id = t.team_id
        JOIN disciplines d ON t.discipline_id = d.discipline_id
        JOIN players p ON mp.player_id = p.player_id
        GROUP BY p.player_id, p.nickname, t.name, d.name
        ORDER BY kda DESC LIMIT ${Number(limit)}`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

// Топ-гравці за дисципліною (pr_top_players_by_discipline). Для дашборду «Top Performers».
export async function getTopPlayers(req, res, next) {
  try {
    const discipline = Number(req.query.discipline_id) || 1;
    const limit = Number(req.query.limit) || 5;
    const rows = await prisma.$queryRawUnsafe('CALL pr_top_players_by_discipline(?, ?)', discipline, limit);
    const raw = Array.isArray(rows?.[0]) ? rows[0] : rows;
    const mapped = (raw || [])
      .filter(r => r && (r.nickname != null || r.f0 != null))
      .map(r => ({
        nickname: r.nickname ?? r.f0,
        team:     r.team     ?? r.f1,
        kills:    Number(r.k ?? r.f2 ?? 0),
        deaths:   Number(r.d ?? r.f3 ?? 0),
        assists:  Number(r.a ?? r.f4 ?? 0),
        kda:      r.kda ?? r.f5,
      }));
    res.json(mapped);
  } catch (err) { next(err); }
}

export async function getPlayerCards(req, res, next) {
  try {
    const { limit = 50 } = req.query;
    const rows = await prisma.$queryRaw`SELECT * FROM vw_player_cards LIMIT ${Number(limit)}`;
    res.json(rows);
  } catch (err) { next(err); }
}
