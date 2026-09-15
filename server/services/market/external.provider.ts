import {
  MarketDataProvider,
  NormalizedTicker,
  NormalizedKline,
  NormalizedDepth,
} from './provider.interface.ts';
import { BinancePublicMarketDataProvider } from '../binance.provider.ts';
import { CandleEngine } from './candle.engine.ts';
import { logger } from '../../logger.ts';

export class ExternalMarketProvider implements MarketDataProvider {
  public readonly name = 'Binance Public Market Data Stream';
  public readonly isLiveExternal = true;

  private tickerCallbacks: ((ticker: NormalizedTicker) => void)[] = [];
  private statusCallbacks: ((status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void)[] = [];
  private status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE' = 'CONNECTING';
  private restSyncInterval: NodeJS.Timeout | null = null;

  public async initialize(): Promise<void> {
    logger.info('Initializing ExternalMarketProvider (Binance Public API)');
    this.status = 'CONNECTING';
    this.notifyStatus('CONNECTING');

    // 1. Initial REST fetch for tickers
    await this.syncTickers();

    // 2. Start WebSocket stream
    BinancePublicMarketDataProvider.startWebSocketStream(
      (ticker) => {
        this.status = 'LIVE';
        this.notifyStatus('LIVE');

        // Feed tick into CandleEngine
        const priceNum = parseFloat(ticker.price);
        const volNum = parseFloat(ticker.volume);
        if (priceNum > 0) {
          CandleEngine.ingestTick(ticker.symbol, priceNum, volNum, ticker.timestamp);
        }

        for (const cb of this.tickerCallbacks) {
          try {
            cb(ticker);
          } catch {}
        }
      },
      (newStatus) => {
        this.status = newStatus;
        this.notifyStatus(newStatus);
      }
    );

    // 3. Fallback REST sync interval (every 10s)
    this.restSyncInterval = setInterval(() => {
      this.syncTickers();
    }, 10000);
  }

  public stop(): void {
    if (this.restSyncInterval) {
      clearInterval(this.restSyncInterval);
      this.restSyncInterval = null;
    }
    BinancePublicMarketDataProvider.stop();
    this.status = 'OFFLINE';
    this.notifyStatus('OFFLINE');
  }

  public onTicker(cb: (ticker: NormalizedTicker) => void): void {
    this.tickerCallbacks.push(cb);
  }

  public onStatus(cb: (status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void): void {
    this.statusCallbacks.push(cb);
  }

  public getStatus(): 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE' {
    return this.status;
  }

  private notifyStatus(st: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') {
    for (const cb of this.statusCallbacks) {
      try {
        cb(st);
      } catch {}
    }
  }

  private async syncTickers() {
    try {
      const tickers = await BinancePublicMarketDataProvider.fetch24hrTickers();
      if (tickers.length > 0) {
        this.status = 'LIVE';
        this.notifyStatus('LIVE');
        for (const t of tickers) {
          const priceNum = parseFloat(t.price);
          const volNum = parseFloat(t.volume);
          if (priceNum > 0) {
            CandleEngine.ingestTick(t.symbol, priceNum, volNum, t.timestamp);
          }
          for (const cb of this.tickerCallbacks) {
            try {
              cb(t);
            } catch {}
          }
        }
      }
    } catch (err) {
      logger.warn({ err }, 'ExternalMarketProvider REST sync failed');
    }
  }

  public async fetch24hrTickers(): Promise<NormalizedTicker[]> {
    return await BinancePublicMarketDataProvider.fetch24hrTickers();
  }

  public async fetchKlines(
    symbol: string,
    timeframe: string,
    limit?: number,
    beforeTime?: number
  ): Promise<NormalizedKline[]> {
    const raw = await BinancePublicMarketDataProvider.fetchKlines(symbol, timeframe, limit, beforeTime);
    if (raw.length > 0) {
      // Seed the engine with these real historical candles
      CandleEngine.seed1mCandles(symbol, raw);
      return raw;
    }
    // Fall back to CandleEngine's aggregated candles
    return CandleEngine.aggregateCandles(symbol, timeframe, limit, beforeTime);
  }

  public async fetchOrderBook(symbol: string, currentPrice: number): Promise<NormalizedDepth> {
    const book = await BinancePublicMarketDataProvider.fetchOrderBook(symbol, currentPrice);
    if (book) return book;

    // Fallback depth calculation
    const asks: [number, number, number][] = [];
    const bids: [number, number, number][] = [];
    let cumAsk = 0;
    for (let i = 1; i <= 8; i++) {
      const p = parseFloat((currentPrice * (1 + i * 0.0006)).toFixed(2));
      const a = parseFloat((Math.random() * 1.5 + 0.1).toFixed(4));
      cumAsk += a;
      asks.push([p, a, parseFloat(cumAsk.toFixed(4))]);
    }
    let cumBid = 0;
    for (let i = 1; i <= 8; i++) {
      const p = parseFloat((currentPrice * (1 - i * 0.0006)).toFixed(2));
      const a = parseFloat((Math.random() * 1.5 + 0.1).toFixed(4));
      cumBid += a;
      bids.push([p, a, parseFloat(cumBid.toFixed(4))]);
    }
    return {
      symbol: symbol.toUpperCase(),
      currentPrice,
      asks: asks.reverse(),
      bids,
    };
  }
}
