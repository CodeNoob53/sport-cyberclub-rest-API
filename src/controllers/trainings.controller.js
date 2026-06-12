import prisma from '../../db.js';

export async function listTrainings(req, res, next) {
  try {
    const { page = 1, limit = 20, team_id, staff_id } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (team_id) where.team_id = Number(team_id);
    if (staff_id) where.staff_id = Number(staff_id);
    const [data, total] = await Promise.all([
      prisma.training_sessions.findMany({ where, skip, take: Number(limit), orderBy: { session_date: 'desc' } }),
      prisma.training_sessions.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getTraining(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.training_sessions.findFirst({ where: { session_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Training session not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function scheduleTraining(req, res, next) {
  try {
    const { team_id, staff_id, session_date, duration_minutes, focus, notes } = req.body;
    await prisma.$queryRawUnsafe(
      'CALL pr_schedule_training(?, ?, ?, ?, ?)',
      Number(team_id), Number(staff_id), new Date(session_date), Number(duration_minutes),
      focus || null
    );
    if (notes) {
      await prisma.$executeRawUnsafe(
        'UPDATE training_sessions SET notes = ? WHERE team_id = ? AND staff_id = ? ORDER BY session_id DESC LIMIT 1',
        notes, Number(team_id), Number(staff_id)
      );
    }
    res.status(201).json({ message: 'Training scheduled' });
  } catch (err) { next(err); }
}

export async function updateTraining(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.training_sessions.update({ where: { session_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteTraining(req, res, next) {
  try {
    await prisma.training_sessions.update({ where: { session_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
