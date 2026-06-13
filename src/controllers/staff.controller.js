import prisma from '../../db.js';

export async function listStaff(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'full_name', order = 'asc', full_name } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (full_name) where.full_name = { contains: full_name };
    const [data, total] = await Promise.all([
      prisma.staff.findMany({
        where, skip, take: Number(limit), orderBy: { [sort]: order },
        include: {
          coach_profiles: true,
          team_staff_assignments: {
            include: { teams: { select: { team_id: true, name: true } } },
            where: { end_date: null }, // тільки активні призначення
          },
        },
      }),
      prisma.staff.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getStaff(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.staff.findFirst({
      where: { staff_id: id, deleted_at: null },
      include: {
        coach_profiles: true,
        team_staff_assignments: {
          include: { teams: { select: { team_id: true, name: true } } },
        },
      },
    });
    if (!item) return res.status(404).json({ error: 'Staff not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createStaff(req, res, next) {
  try {
    const item = await prisma.staff.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateStaff(req, res, next) {
  try {
    const id = Number(req.params.id);
    // updateMany підтримує non-unique поля у where (deleted_at)
    const result = await prisma.staff.updateMany({
      where: { staff_id: id, deleted_at: null },
      data: { ...req.body, updated_at: new Date() },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Staff not found' });
    const item = await prisma.staff.findUnique({ where: { staff_id: id }, include: { coach_profiles: true } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteStaff(req, res, next) {
  try {
    const result = await prisma.staff.updateMany({
      where: { staff_id: Number(req.params.id), deleted_at: null },
      data: { deleted_at: new Date() },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Staff not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}
