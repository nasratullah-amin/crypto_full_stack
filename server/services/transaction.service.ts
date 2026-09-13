import { prisma } from '../db/prisma.ts';

export class TransactionService {
  static async listUserTransactions(userId: string, page = 1, limit = 20, type?: string) {
    const skip = (page - 1) * limit;
    const where: any = { userId };
    if (type) where.type = type.toUpperCase();

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        include: { asset: true },
      }),
      prisma.transaction.count({ where }),
    ]);

    return {
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}
