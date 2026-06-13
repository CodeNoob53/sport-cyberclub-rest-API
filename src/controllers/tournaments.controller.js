import prisma from '../../db.js';

export async function listTournaments(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'start_date', order = 'desc', discipline_id, name } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (name) where.name = { contains: name };
    if (discipline_id) where.discipline_id = Number(discipline_id);
    const [data, total] = await Promise.all([
      prisma.tournaments.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order }, include: { disciplines: true } }),
      prisma.tournaments.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getTournament(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.tournaments.findFirst({ where: { tournament_id: id, deleted_at: null }, include: { disciplines: true } });
    if (!item) return res.status(404).json({ error: 'Tournament not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createTournament(req, res, next) {
  try {
    const data = { ...req.body };
    if (data.start_date) data.start_date = new Date(data.start_date);
    if (data.end_date)   data.end_date   = new Date(data.end_date);
    const item = await prisma.tournaments.create({ data });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateTournament(req, res, next) {
  try {
    const id = Number(req.params.id);
    const data = { ...req.body, updated_at: new Date() };
    if (data.start_date) data.start_date = new Date(data.start_date);
    if (data.end_date)   data.end_date   = new Date(data.end_date);
    const item = await prisma.tournaments.update({ where: { tournament_id: id, deleted_at: null }, data });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteTournament(req, res, next) {
  try {
    await prisma.tournaments.update({ where: { tournament_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}

export async function addTournamentResult(req, res, next) {
  try {
    const { participant_id, final_place, prize_earned } = req.body;
    const rows = await prisma.$queryRawUnsafe(
      'CALL pr_add_tournament_result(?, ?, ?)',
      Number(participant_id), Number(final_place), Number(prize_earned)
    );
    res.status(201).json({ message: 'Result added', data: rows[0] });
  } catch (err) { next(err); }
}
