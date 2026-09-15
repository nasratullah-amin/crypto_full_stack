import { prisma } from '../db/prisma.ts';
import { MarketDataService } from './market-data.service.ts';
import { logger } from '../logger.ts';

export class MarketService {
  static async initializeMarket() {
    // 1. Ensure basic seed history exists
    const assets = await prisma.asset.findMany();
    for (const asset of assets) {
      if (asset.symbol === 'USDT') continue;
      const historyCount = await prisma.priceHistory.count({ where: { assetId: asset.id } });
      if (historyCount === 0) {
        await prisma.priceHistory.create({
          data: {
            assetId: asset.id,
            price: asset.currentPrice,
            timestamp: new Date(),
          },
        });
      }
    }

    // 2. Initialize Binance Market Data Service
    await MarketDataService.initialize();
  }

  static startSimulation() {
    // Backwards compatibility alias for server lifecycle
    MarketDataService.initialize().catch((err) => {
      logger.error({ err }, 'Failed to initialize market service');
    });
  }

  static stopSimulation() {
    MarketDataService.stop();
  }

  static async getMarketsOverview() {
    return await MarketDataService.getMarkets();
  }

  static async getAssetPriceHistory(
    symbol: string,
    timeframe: string = '15m',
    limit?: number,
    before?: number
  ) {
    return await MarketDataService.getPriceHistoryAndCandles(symbol, timeframe, limit, before);
  }

  static async getOrderBook(symbol: string) {
    return await MarketDataService.getOrderBook(symbol);
  }

  static async getRecentTrades(symbol: string, limit: number = 30) {
    return await MarketDataService.getRecentTrades(symbol, limit);
  }

  static getMarketStatus() {
    return MarketDataService.getMarketStatus();
  }
}
