import prisma from '../../db.js';

export async function listDisciplines(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'name', order = 'asc', name } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (name) where.name = { contains: name };
    const [data, total] = await Promise.all([
      prisma.disciplines.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order } }),
      prisma.disciplines.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getDiscipline(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.disciplines.findFirst({ where: { discipline_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Discipline not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createDiscipline(req, res, next) {
  try {
    const item = await prisma.disciplines.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateDiscipline(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.disciplines.update({ where: { discipline_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteDiscipline(req, res, next) {
  try {
    await prisma.disciplines.update({ where: { discipline_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}

export async function getTopPlayersByDiscipline(req, res, next) {
  try {
    const id = Number(req.params.id);
    const limit = Number(req.query.limit) || 10;
    const rows = await prisma.$queryRawUnsafe('CALL pr_top_players_by_discipline(?, ?)', id, limit);
    res.json(Array.isArray(rows?.[0]) ? rows[0] : rows);
  } catch (err) { next(err); }
}
