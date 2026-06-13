import prisma from '../../db.js';

export async function listPlayers(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'created_at', order = 'desc', nickname, nationality, minRating, discipline_id } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (nickname) where.nickname = { contains: nickname };
    if (nationality) where.nationality = { contains: nationality };
    if (minRating !== undefined) where.rating = { gte: Number(minRating) };

    // Фільтр по грі (дисципліні): через активний контракт → команду
    if (discipline_id) {
      const ids = await prisma.$queryRaw`
        SELECT DISTINCT pc.player_id
        FROM player_contracts pc
        JOIN teams t ON pc.team_id = t.team_id AND t.deleted_at IS NULL
        WHERE t.discipline_id = ${Number(discipline_id)}
          AND pc.status = 'active' AND pc.deleted_at IS NULL`;
      where.player_id = { in: ids.map(r => r.player_id) };
    }

    const [data, total] = await Promise.all([
      prisma.players.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order } }),
      prisma.players.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getPlayer(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows, player, contractRows] = await Promise.all([
      prisma.$queryRaw`SELECT * FROM vw_player_cards WHERE player_id = ${id}`,
      prisma.players.findFirst({ where: { player_id: id, deleted_at: null } }),
      prisma.$queryRaw`
        SELECT pc.role, pc.salary, pc.status, pc.start_date, pc.end_date, pc.contract_id,
               t.name AS team_name, t.team_id, d.name AS discipline
        FROM player_contracts pc
        JOIN teams t ON pc.team_id = t.team_id AND t.deleted_at IS NULL
        JOIN disciplines d ON t.discipline_id = d.discipline_id
        WHERE pc.player_id = ${id} AND pc.status = 'active' AND pc.deleted_at IS NULL
        ORDER BY pc.start_date DESC LIMIT 1`,
    ]);
    if (!rows.length && !player) return res.status(404).json({ error: 'Player not found' });
    const view = rows[0] || {};
    const contract = contractRows[0] || null;
    res.json({
      ...view,
      player_id: view.player_id ?? player?.player_id,
      full_name: view.full_name ?? player?.full_name,
      nickname: view.nickname ?? player?.nickname,
      rating: view.rating ?? player?.rating,
      bio: player?.bio ?? null,
      dob: player?.dob ?? null,
      nationality: player?.nationality ?? view.nationality ?? null,
      team_name: view.team_name ?? contract?.team_name ?? null,
      team_id: view.team_id ?? contract?.team_id ?? null,
      discipline: view.discipline ?? contract?.discipline ?? null,
      current_role: view.current_role ?? contract?.role ?? null,
      salary: view.salary ?? contract?.salary ?? null,
      contract_status: contract?.status ?? null,
      contract_start: contract?.start_date ?? null,
      contract_end: contract?.end_date ?? null,
    });
  } catch (err) { next(err); }
}

export async function createPlayer(req, res, next) {
  try {
    const { full_name, nickname, nationality, rating, dob, bio } = req.body;
    const data = {
      full_name, nickname,
      ...(nationality && { nationality }),
      ...(rating !== undefined && { rating: Number(rating) }),
      ...(dob && { dob: new Date(dob) }),
      ...(bio && { bio }),
    };
    const player = await prisma.players.create({ data });
    res.status(201).json(player);
  } catch (err) { next(err); }
}

export async function updatePlayer(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { full_name, nickname, nationality, rating, dob, bio } = req.body;
    const data = {
      updated_at: new Date(),
      ...(full_name && { full_name }),
      ...(nickname && { nickname }),
      ...(nationality !== undefined && { nationality }),
      ...(rating !== undefined && { rating: Number(rating) }),
      ...(dob && { dob: new Date(dob) }),
      ...(bio !== undefined && { bio }),
    };
    const player = await prisma.players.update({
      where: { player_id: id, deleted_at: null },
      data,
    });
    res.json(player);
  } catch (err) { next(err); }
}

export async function deletePlayer(req, res, next) {
  try {
    const id = Number(req.params.id);
    await prisma.players.update({
      where: { player_id: id, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    res.status(204).end();
  } catch (err) { next(err); }
}
