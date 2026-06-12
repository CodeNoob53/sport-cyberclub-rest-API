import prisma from '../../db.js';

export async function getStandings(req, res, next) {
  try {
    const { tournament_id } = req.query;
    let rows;
    if (tournament_id) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_standings WHERE tournament_id = ${Number(tournament_id)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_standings`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getMatchResults(req, res, next) {
  try {
    const { tournament_id, limit = 50 } = req.query;
    let rows;
    if (tournament_id) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_match_results WHERE tournament_id = ${Number(tournament_id)} LIMIT ${Number(limit)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_match_results LIMIT ${Number(limit)}`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getAchievements(req, res, next) {
  try {
    const { organization_id } = req.query;
    let rows;
    if (organization_id) {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_achievements WHERE organization_id = ${Number(organization_id)}`;
    } else {
      rows = await prisma.$queryRaw`SELECT * FROM vw_team_achievements`;
    }
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getKda(req, res, next) {
  try {
    const { team_id, limit = 50 } = req.query;
    let rows;
    if (team_id) {
      rows = await prisma.$queryRaw`SELECT * FROM match_players WHERE team_id = ${Number(team_id)} LIMIT ${Number(limit)}`;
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
