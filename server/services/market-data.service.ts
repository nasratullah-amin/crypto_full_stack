import { Response } from 'express';
import { prisma } from '../db/prisma.ts';
import { config } from '../config.ts';
import { logger } from '../logger.ts';
import {
  MarketDataProvider,
  NormalizedTicker,
  NormalizedKline,
  NormalizedDepth,
  MarketTradeTapeItem,
} from './market/provider.interface.ts';
import { SimulatedMarketProvider } from './market/simulated.provider.ts';
import { ExternalMarketProvider } from './market/external.provider.ts';
import { CandleEngine, SUPPORTED_TIMEFRAMES } from './market/candle.engine.ts';
import { PositionService } from './position.service.ts';

export interface MarketStateItem {
  id: string;
  symbol: string;
  name: string;
  currentPrice: string;
  previousPrice: string;
  price: string;
  change24h: string;
  simulatedVolume: string;
  isTradable: boolean;
  highPrice?: string;
  lowPrice?: string;
  lastUpdated: number;
}

export class MarketDataService {
  private static tickers: Map<string, NormalizedTicker> = new Map();
  private static lastDbSync: Map<string, number> = new Map();
  private static status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE' = 'CONNECTING';
  private static sseClients: Set<Response> = new Set();
  private static activeProvider: MarketDataProvider | null = null;
  private static isInitialized = false;

  public static async initialize() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // Determine provider: Simulated is default for reliable quantitative exchange simulation;
    // External can be activated when explicitly configured or requested.
    const useExternal = process.env.MARKET_DATA_PROVIDER === 'external';
    if (useExternal) {
      logger.info('Initializing MarketDataService with ExternalMarketProvider (Binance Public API)');
      this.activeProvider = new ExternalMarketProvider();
    } else {
      logger.info('Initializing MarketDataService with SimulatedMarketProvider (Quantitative Engine)');
      this.activeProvider = new SimulatedMarketProvider();
    }

    this.activeProvider.onTicker((ticker) => {
      this.handleLiveTicker(ticker, true);
    });

    if (this.activeProvider.onOrderBook) {
      this.activeProvider.onOrderBook((depth) => {
        this.broadcastOrderBook(depth);
      });
    }

    if (this.activeProvider.onTrade) {
      this.activeProvider.onTrade((trade) => {
        this.broadcastTrade(trade);
      });
    }

    this.activeProvider.onStatus((newStatus) => {
      this.status = newStatus;
      this.broadcastStatus();
    });

    await this.activeProvider.initialize();

    // Fetch initial tickers to populate in-memory map
    const initialTickers = await this.activeProvider.fetch24hrTickers();
    for (const t of initialTickers) {
      this.handleLiveTicker(t, false);
    }
    this.status = 'LIVE';
    this.broadcastStatus();
  }

  public static handleLiveTicker(ticker: NormalizedTicker, broadcast = true) {
    this.tickers.set(ticker.symbol, ticker);
    this.status = 'LIVE';

    const priceNum = parseFloat(ticker.price);
    const volNum = parseFloat(ticker.volume);
    if (priceNum > 0) {
      // Ingest tick into CandleEngine to update active live candle
      const { updatedActive } = CandleEngine.ingestTick(ticker.symbol, priceNum, volNum, ticker.timestamp);
      
      if (broadcast) {
        // Broadcast active candle update for real-time chart pulse
        this.broadcastCandle(ticker.symbol, updatedActive);
      }

      // Live Position Engine: Update live P&L and evaluate TP/SL and liquidations
      PositionService.onPriceTick(ticker.symbol, priceNum, ticker.timestamp).catch((err) => {
        logger.error({ err, symbol: ticker.symbol }, 'Error in PositionService.onPriceTick');
      });
    }

    // Synchronize to Database (debounced to once every 10 seconds per asset to optimize PostgreSQL I/O)
    const now = Date.now();
    const lastSync = this.lastDbSync.get(ticker.symbol) || 0;
    if (now - lastSync > 10000) {
      this.lastDbSync.set(ticker.symbol, now);
      this.persistTickerToDb(ticker).catch((err) => {
        logger.warn({ symbol: ticker.symbol, err }, 'Failed to persist ticker to database');
      });
    }

    if (broadcast) {
      this.broadcastTicker(ticker);
    }
  }

  private static async persistTickerToDb(ticker: NormalizedTicker) {
    try {
      const asset = await prisma.asset.findUnique({ where: { symbol: ticker.symbol } });
      if (!asset) return;

      await prisma.asset.update({
        where: { id: asset.id },
        data: {
          currentPrice: ticker.price,
          previousPrice: asset.currentPrice,
          change24h: ticker.priceChangePercent,
          simulatedVolume: ticker.volume,
        },
      });

      await prisma.priceHistory.create({
        data: {
          assetId: asset.id,
          price: ticker.price,
          timestamp: new Date(ticker.timestamp),
        },
      });
    } catch (err) {
      logger.warn({ symbol: ticker.symbol, err }, 'Database error in persistTickerToDb');
    }
  }

  public static getCurrentPrice(symbol: string): { price: string; isStale: boolean } {
    const clean = symbol.toUpperCase().trim();
    if (clean === config.QUOTE_ASSET_SYMBOL || clean === 'USDT' || clean === 'USDT/USDT') {
      return { price: '1.00', isStale: false };
    }

    const upper = clean.replace('/USDT', '').replace('USDT', '');
    if (upper === config.QUOTE_ASSET_SYMBOL || !upper) {
      return { price: '1.00', isStale: false };
    }

    const ticker = this.tickers.get(upper);
    if (ticker) {
      const isStale = Date.now() - ticker.timestamp > config.MARKET_DATA_MAX_AGE_MS;
      return { price: ticker.price, isStale };
    }

    return { price: '0.00', isStale: true };
  }

  public static getMarketStatus(): {
    status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE';
    provider: string;
    isSimulated: boolean;
    lastSync: string;
    assetsTracked: number;
  } {
    const isSimulated = !this.activeProvider?.isLiveExternal;
    return {
      status: this.status,
      provider: this.activeProvider?.name || (isSimulated ? 'Quantitative Market Simulator' : 'Binance Public Stream'),
      isSimulated,
      lastSync: new Date().toISOString(),
      assetsTracked: this.tickers.size,
    };
  }

  public static async getMarkets(): Promise<MarketStateItem[]> {
    const assets = await prisma.asset.findMany();
    return assets.map((a) => {
      const live = this.tickers.get(a.symbol);
      const price = live ? live.price : a.currentPrice;
      const change24h = live ? live.priceChangePercent : a.change24h;
      const volume = live ? live.volume : a.simulatedVolume;

      return {
        id: a.id,
        symbol: a.symbol,
        name: a.name,
        currentPrice: price,
        previousPrice: a.previousPrice || price,
        price,
        change24h,
        simulatedVolume: volume,
        isTradable: a.isTradable,
        highPrice: live?.highPrice,
        lowPrice: live?.lowPrice,
        lastUpdated: live?.timestamp || Date.now(),
      };
    });
  }

  public static async getPriceHistoryAndCandles(
    symbol: string,
    timeframe: string = '15m',
    limit?: number,
    beforeTime?: number
  ) {
    const sym = symbol.toUpperCase();
    const asset = await prisma.asset.findUnique({ where: { symbol: sym } });

    // 1. Fetch multi-timeframe aggregated candles from active provider / CandleEngine
    let candles: NormalizedKline[] = [];
    if (this.activeProvider) {
      candles = await this.activeProvider.fetchKlines(sym, timeframe, limit, beforeTime);
    } else {
      candles = CandleEngine.aggregateCandles(sym, timeframe, limit, beforeTime);
    }

    // 2. If candles are empty, fallback to DB history aggregation
    if (candles.length === 0 && asset) {
      candles = await this.buildCandlesFromDbHistory(asset.id, timeframe);
    }

    // 3. Ensure valid OHLC relationships
    candles = candles.map((c) => CandleEngine.sanitizeKline(c)).sort((a, b) => a.time - b.time);

    // 4. Align most recent candle close with live ticker price ONLY if inspecting latest candles (no beforeTime)
    const liveTicker = this.tickers.get(sym);
    if (!beforeTime && liveTicker && candles.length > 0) {
      const lastCandle = candles[candles.length - 1];
      const livePrice = parseFloat(liveTicker.price);
      if (!isNaN(livePrice) && livePrice > 0) {
        lastCandle.close = livePrice;
        lastCandle.high = Math.max(lastCandle.high, livePrice);
        lastCandle.low = Math.min(lastCandle.low, livePrice);
      }
    }

    const parsedHistory = candles.map((c) => ({
      price: c.close,
      timestamp: c.timestamp,
    }));

    const currentPrice = liveTicker ? liveTicker.price : asset?.currentPrice || '0.00';
    const change24h = liveTicker ? liveTicker.priceChangePercent : asset?.change24h || '0.00';

    return {
      symbol: sym,
      name: asset?.name || sym,
      currentPrice,
      change24h,
      timeframe,
      history: parsedHistory,
      candles,
      hasMore: candles.length > 0,
      oldestTimestamp: candles.length > 0 ? candles[0].time : null,
      newestTimestamp: candles.length > 0 ? candles[candles.length - 1].time : null,
      status: this.status,
      isSimulated: !this.activeProvider?.isLiveExternal,
    };
  }

  private static async buildCandlesFromDbHistory(assetId: string, timeframe: string): Promise<NormalizedKline[]> {
    const now = Date.now();
    const tfConfig = SUPPORTED_TIMEFRAMES[timeframe.toLowerCase()] || SUPPORTED_TIMEFRAMES['15m'];
    const bucketMs = tfConfig.intervalMs;
    const cutoff = new Date(now - tfConfig.defaultLimit * bucketMs);

    const history = await prisma.priceHistory.findMany({
      where: {
        assetId,
        timestamp: { gte: cutoff },
      },
      orderBy: { timestamp: 'asc' },
    });

    const parsedHistory = history.map((h) => ({
      price: parseFloat(h.price),
      timestamp: h.timestamp,
    }));

    const candles: NormalizedKline[] = [];
    if (parsedHistory.length > 0) {
      const startTime = cutoff.getTime();
      let prevClose = parsedHistory[0].price;

      for (let t = startTime; t <= now; t += bucketMs) {
        const nextT = t + bucketMs;
        const pts = parsedHistory.filter((p) => {
          const ptTime = new Date(p.timestamp).getTime();
          return ptTime >= t && ptTime < nextT;
        });

        if (pts.length > 0) {
          const open = pts[0].price;
          const close = pts[pts.length - 1].price;
          const high = Math.max(...pts.map((p) => p.price));
          const low = Math.min(...pts.map((p) => p.price));
          prevClose = close;
          candles.push({
            time: t,
            timestamp: new Date(t).toISOString(),
            open,
            high,
            low,
            close,
            volume: pts.length * 100,
          });
        } else if (candles.length > 0) {
          candles.push({
            time: t,
            timestamp: new Date(t).toISOString(),
            open: prevClose,
            high: prevClose,
            low: prevClose,
            close: prevClose,
            volume: 0,
          });
        }
      }
    }

    return candles;
  }

  public static async getOrderBook(symbol: string): Promise<NormalizedDepth> {
    const sym = symbol.toUpperCase();
    const livePrice = parseFloat(this.getCurrentPrice(sym).price) || 100;

    if (this.activeProvider) {
      return await this.activeProvider.fetchOrderBook(sym, livePrice);
    }

    // Default depth generator
    const asks: [number, number, number][] = [];
    const bids: [number, number, number][] = [];
    let cumAsk = 0;
    for (let i = 1; i <= 8; i++) {
      const price = parseFloat((livePrice * (1 + i * 0.0006)).toFixed(livePrice >= 100 ? 2 : 4));
      const amount = parseFloat((Math.random() * 1.5 + 0.1).toFixed(4));
      cumAsk += amount;
      asks.push([price, amount, parseFloat(cumAsk.toFixed(4))]);
    }
    let cumBid = 0;
    for (let i = 1; i <= 8; i++) {
      const price = parseFloat((livePrice * (1 - i * 0.0006)).toFixed(livePrice >= 100 ? 2 : 4));
      const amount = parseFloat((Math.random() * 1.5 + 0.1).toFixed(4));
      cumBid += amount;
      bids.push([price, amount, parseFloat(cumBid.toFixed(4))]);
    }

    return {
      symbol: sym,
      currentPrice: livePrice,
      asks: asks.reverse(),
      bids,
    };
  }

  // SSE Stream Methods
  public static addSSEClient(res: Response) {
    this.sseClients.add(res);
    res.on('close', () => {
      this.sseClients.delete(res);
    });

    // Send initial status and snapshot
    const snapshot = Array.from(this.tickers.values());
    res.write(`event: snapshot\ndata: ${JSON.stringify({ status: this.status, tickers: snapshot, isSimulated: !this.activeProvider?.isLiveExternal })}\n\n`);
  }

  public static getActiveProvider(): MarketDataProvider | null {
    return this.activeProvider;
  }

  public static async getRecentTrades(symbol: string, limit: number = 30): Promise<MarketTradeTapeItem[]> {
    const sym = symbol.toUpperCase();
    if (this.activeProvider && this.activeProvider.fetchRecentTrades) {
      return await this.activeProvider.fetchRecentTrades(sym, limit);
    }
    return [];
  }

  private static broadcastOrderBook(depth: NormalizedDepth) {
    if (this.sseClients.size === 0) return;
    const payload = JSON.stringify(depth);
    for (const client of this.sseClients) {
      try {
        client.write(`event: orderbook\ndata: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private static broadcastTrade(trade: MarketTradeTapeItem) {
    if (this.sseClients.size === 0) return;
    const payload = JSON.stringify(trade);
    for (const client of this.sseClients) {
      try {
        client.write(`event: trade\ndata: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private static broadcastTicker(ticker: NormalizedTicker) {
    if (this.sseClients.size === 0) return;
    const payload = JSON.stringify(ticker);
    for (const client of this.sseClients) {
      try {
        client.write(`event: ticker\ndata: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private static broadcastCandle(symbol: string, candle: NormalizedKline) {
    if (this.sseClients.size === 0) return;
    const payload = JSON.stringify({ symbol, candle });
    for (const client of this.sseClients) {
      try {
        client.write(`event: candle\ndata: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  public static broadcastPositions(positions: any[]) {
    if (this.sseClients.size === 0) return;
    const payload = JSON.stringify(positions);
    for (const client of this.sseClients) {
      try {
        client.write(`event: positions\ndata: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private static broadcastStatus() {
    if (this.sseClients.size === 0) return;
    const payload = JSON.stringify({
      status: this.status,
      provider: this.activeProvider?.name || 'Khan Quantitative Market Simulator',
      isSimulated: !this.activeProvider?.isLiveExternal,
    });
    for (const client of this.sseClients) {
      try {
        client.write(`event: status\ndata: ${payload}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  public static stop() {
    if (this.activeProvider) {
      this.activeProvider.stop();
      this.activeProvider = null;
    }
    this.isInitialized = false;
  }
}
