import prisma from '../../db.js';

export async function listExternalAccounts(req, res, next) {
  try {
    const { page = 1, limit = 20, player_id, platform_id } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (player_id) where.player_id = Number(player_id);
    if (platform_id) where.platform_id = Number(platform_id);
    const [data, total] = await Promise.all([
      prisma.external_accounts.findMany({ where, skip, take: Number(limit), include: { external_platforms: { select: { name: true } } } }),
      prisma.external_accounts.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getExternalAccount(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.external_accounts.findFirst({ where: { account_id: id, deleted_at: null } });
    if (!item) return res.status(404).json({ error: 'Account not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createExternalAccount(req, res, next) {
  try {
    const item = await prisma.external_accounts.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateExternalAccount(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.external_accounts.update({ where: { account_id: id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteExternalAccount(req, res, next) {
  try {
    await prisma.external_accounts.update({ where: { account_id: Number(req.params.id), deleted_at: null }, data: { deleted_at: new Date() } });
    res.status(204).end();
  } catch (err) { next(err); }
}
