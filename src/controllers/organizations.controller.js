import prisma from '../../db.js';

export async function listOrganizations(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'created_at', order = 'desc', name } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (name) where.name = { contains: name };
    const [data, total] = await Promise.all([
      prisma.organizations.findMany({ where, skip, take: Number(limit), orderBy: { [sort]: order } }),
      prisma.organizations.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getOrganization(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.organizations.findFirst({ where: { organization_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Organization not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createOrganization(req, res, next) {
  try {
    const item = await prisma.organizations.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateOrganization(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.organizations.update({ where: { organization_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteOrganization(req, res, next) {
  try {
    await prisma.organizations.update({ where: { organization_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
