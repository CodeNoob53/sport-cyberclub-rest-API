import prisma from '../../db.js';

export async function listEquipment(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'name', order = 'asc', team_id, type, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (team_id) where.team_id = Number(team_id);
    if (type) where.type = type;
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      prisma.equipment.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order } }),
      prisma.equipment.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getEquipment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.equipment.findFirst({ where: { equip_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Equipment not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createEquipment(req, res, next) {
  try {
    const item = await prisma.equipment.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateEquipment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.equipment.update({ where: { equip_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteEquipment(req, res, next) {
  try {
    await prisma.equipment.update({ where: { equip_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
