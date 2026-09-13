import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/response.ts';

export class AssetService {
  static async listAll(tradableOnly = false) {
    return await prisma.asset.findMany({
      where: tradableOnly ? { isTradable: true } : undefined,
    });
  }

  static async getById(id: string) {
    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) {
      throw new AppError('ASSET_NOT_FOUND', 'Cryptocurrency asset not found', 404);
    }
    return asset;
  }

  static async getBySymbol(symbol: string) {
    const asset = await prisma.asset.findUnique({ where: { symbol: symbol.toUpperCase() } });
    if (!asset) {
      throw new AppError('ASSET_NOT_FOUND', `Asset with symbol ${symbol.toUpperCase()} not found`, 404);
    }
    return asset;
  }
}
