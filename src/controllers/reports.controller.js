import prisma from '../../db.js';

export async function getStandings(req, res, next) {
  try {
    const { team_id } = req.query;
    let rows;
    if (team_id) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_standings WHERE team_id = ${Number(team_id)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_standings`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getMatchResults(req, res, next) {
  try {
    const { tournament, limit = 50 } = req.query;
    let rows;
    if (tournament) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_match_results WHERE tournament LIKE ${'%' + tournament + '%'} LIMIT ${Number(limit)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_match_results LIMIT ${Number(limit)}`;
    }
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
    const { player_id, limit = 50 } = req.query;
    let rows;
    if (player_id) {
      rows = await prisma.$queryRaw`SELECT * FROM match_players WHERE player_id = ${Number(player_id)} LIMIT ${Number(limit)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM match_players LIMIT ${Number(limit)}`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getPlayerCards(req, res, next) {
  try {
    const { limit = 50 } = req.query;
    const rows = await prisma.$queryRaw`SELECT * FROM vw_player_cards LIMIT ${Number(limit)}`;
    res.json(rows);
  } catch (err) { next(err); }
}
