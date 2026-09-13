import { prisma } from '../db/prisma.ts';
import { FinancialMath } from '../utils/math.ts';

export interface RecordLedgerParams {
  userId: string;
  balanceId: string;
  assetSymbol: string;
  amountChange: string;
  balanceAfter: string;
  referenceType: string;
  referenceId: string;
}

export class LedgerService {
  static async recordEntry(params: RecordLedgerParams, txPrisma = prisma) {
    return await txPrisma.ledgerEntry.create({
      data: {
        userId: params.userId,
        balanceId: params.balanceId,
        assetSymbol: params.assetSymbol.toUpperCase(),
        amountChange: FinancialMath.formatSigned(params.amountChange),
        balanceAfter: params.balanceAfter,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
      },
    });
  }

  static async getLedgerHistory(userId: string, page = 1, limit = 20, assetSymbol?: string, referenceType?: string) {
    const skip = (page - 1) * limit;
    const where: any = { userId };
    if (assetSymbol) where.assetSymbol = assetSymbol.toUpperCase();
    if (referenceType) where.referenceType = referenceType;

    const [entries, total] = await Promise.all([
      prisma.ledgerEntry.findMany({
        where,
        skip,
        take: limit,
      }),
      prisma.ledgerEntry.count({ where }),
    ]);

    return {
      entries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}
