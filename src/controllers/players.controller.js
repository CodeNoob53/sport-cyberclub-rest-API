import prisma from '../../db.js';

export async function listPlayers(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'created_at', order = 'desc', nickname, nationality, minRating } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (nickname) where.nickname = { contains: nickname };
    if (nationality) where.nationality = { contains: nationality };
    if (minRating !== undefined) where.rating = { gte: Number(minRating) };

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
    const rows = await prisma.$queryRaw`
      SELECT * FROM vw_player_cards WHERE player_id = ${id}
    `;
    if (!rows.length) return res.status(404).json({ error: 'Player not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
}

export async function createPlayer(req, res, next) {
  try {
    const player = await prisma.players.create({ data: req.body });
    res.status(201).json(player);
  } catch (err) { next(err); }
}

export async function updatePlayer(req, res, next) {
  try {
    const id = Number(req.params.id);
    const player = await prisma.players.update({
      where: { player_id: id, deleted_at: null },
      data: { ...req.body, updated_at: new Date() },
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
