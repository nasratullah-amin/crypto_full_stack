import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/response.ts';
import { FinancialMath } from '../utils/math.ts';

export class AdminService {
  static async getUsers(page = 1, limit = 20, search?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    const sanitizedUsers = users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      status: u.status,
      createdAt: u.createdAt,
    }));

    return {
      users: sanitizedUsers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  static async updateUserStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED', adminUserId: string) {
    if (userId === adminUserId) {
      throw new AppError('SELF_ACTION_FORBIDDEN', 'Administrators cannot alter their own status', 400);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status },
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      status: updated.status,
    };
  }

  static async getAssets() {
    return await prisma.asset.findMany();
  }

  static async updateAssetStatus(assetId: string, isTradable: boolean) {
    const updated = await prisma.asset.update({
      where: { id: assetId },
      data: { isTradable },
    });
    return updated;
  }

  static async getTransactions(page = 1, limit = 20, type?: string, status?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (type) where.type = type.toUpperCase();
    if (status) where.status = status.toUpperCase();

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        include: { asset: true, user: true },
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

  static async getStats() {
    const [totalUsers, totalTrades, totalTransactions, assets] = await Promise.all([
      prisma.user.count(),
      prisma.trade.count(),
      prisma.transaction.count(),
      prisma.asset.findMany(),
    ]);

    let totalSimulatedVolume = '0.00';
    for (const a of assets) {
      totalSimulatedVolume = FinancialMath.add(totalSimulatedVolume, a.simulatedVolume);
    }

    return {
      totalUsers,
      totalTrades,
      totalTransactions,
      totalSimulatedVolume: FinancialMath.formatCurrency(totalSimulatedVolume, 2),
      activeAssetsCount: assets.filter((a) => a.isTradable).length,
    };
  }
}
