import prisma from '../../db.js';

export async function listSponsors(req, res, next) {
  try {
    const { page = 1, limit = 20, sort = 'company_name', order = 'asc', company_name } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = { deleted_at: null };
    if (company_name) where.company_name = { contains: company_name };
    const [data, total] = await Promise.all([
      prisma.sponsors.findMany({
        where, skip, take: Number(limit), orderBy: { [sort]: order },
        include: {
          sponsor_contracts: {
            where: { status: 'active' },
            select: { contract_id: true, team_id: true, amount: true, start_date: true, end_date: true, status: true },
          },
        },
      }),
      prisma.sponsors.count({ where }),
    ]);
    res.json({ data, total, page: Number(page), limit: Number(limit) });
  } catch (err) { next(err); }
}

export async function getSponsor(req, res, next) {
  try {
    const id = Number(req.params.id);
    const item = await prisma.sponsors.findFirst({
      where: { sponsor_id: id, deleted_at: null },
      include: { sponsor_contracts: true },
    });
    if (!item) return res.status(404).json({ error: 'Sponsor not found' });
    res.json(item);
  } catch (err) { next(err); }
}

export async function createSponsor(req, res, next) {
  try {
    const item = await prisma.sponsors.create({ data: req.body });
    res.status(201).json(item);
  } catch (err) { next(err); }
}

export async function updateSponsor(req, res, next) {
  try {
    const id = Number(req.params.id);
    const result = await prisma.sponsors.updateMany({
      where: { sponsor_id: id, deleted_at: null },
      data: { ...req.body, updated_at: new Date() },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Sponsor not found' });
    const item = await prisma.sponsors.findUnique({ where: { sponsor_id: id } });
    res.json(item);
  } catch (err) { next(err); }
}

export async function deleteSponsor(req, res, next) {
  try {
    const result = await prisma.sponsors.updateMany({
      where: { sponsor_id: Number(req.params.id), deleted_at: null },
      data: { deleted_at: new Date() },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Sponsor not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}
