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

// Присутність на сесії: список гравців ростера команди + їхній статус (present/absent/excused)
export async function getTrainingAttendance(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await prisma.$queryRaw`
      SELECT p.player_id, p.nickname, p.full_name, ta.status
      FROM training_sessions ts
      JOIN roster_memberships rm ON rm.team_id = ts.team_id AND rm.deleted_at IS NULL
        AND rm.roster_status IN ('active','substitute','stand_in','loan')
        AND rm.start_date <= DATE(ts.session_date)
        AND COALESCE(rm.end_date, '9999-12-31') >= DATE(ts.session_date)
      JOIN players p ON rm.player_id = p.player_id AND p.deleted_at IS NULL
      LEFT JOIN training_attendance ta ON ta.session_id = ts.session_id AND ta.player_id = p.player_id
      WHERE ts.session_id = ${id} AND ts.deleted_at IS NULL
      ORDER BY p.nickname`;
    res.json(rows);
  } catch (err) { next(err); }
}

// Масове збереження присутності (bulk upsert) — для чекбоксів «Відмітити всіх»
export async function setTrainingAttendance(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { records } = req.body; // [{ player_id, status }]
    await prisma.$transaction(
      (records || []).map(r =>
        prisma.training_attendance.upsert({
          where: { session_id_player_id: { session_id: id, player_id: Number(r.player_id) } },
          update: { status: r.status },
          create: { session_id: id, player_id: Number(r.player_id), status: r.status },
        })
      )
    );
    res.json({ updated: (records || []).length });
  } catch (err) { next(err); }
}
