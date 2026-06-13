import prisma from '../../db.js';

export async function listTournamentParticipants(req, res, next) {
  try {
    const { page = 1, limit = 20, tournament_id, team_id, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (tournament_id) where.tournament_id = Number(tournament_id);
    if (team_id) where.team_id = Number(team_id);
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      prisma.tournament_participants.findMany({ where, skip, take: Number(limit), include: { teams: { select: { name: true } }, tournaments: { select: { name: true } } } }),
      prisma.tournament_participants.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getTournamentParticipant(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.tournament_participants.findFirst({ where: { participant_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Participant not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createTournamentParticipant(req, res, next) {
  try {
    const item = await prisma.tournament_participants.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateTournamentParticipant(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.tournament_participants.update({ where: { participant_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteTournamentParticipant(req, res, next) {
  try {
    await prisma.tournament_participants.update({ where: { participant_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
