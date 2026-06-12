import { PrismaClient } from '@prisma/client';

// BigInt fields from SQL views/aggregates are not JSON-serializable by default
BigInt.prototype.toJSON = function () { return this.toString(); };

const prisma = new PrismaClient();
export default prisma;
