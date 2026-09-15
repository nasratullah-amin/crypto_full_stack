import { config } from '../config.ts';
import { logger } from '../logger.ts';

export interface NormalizedTicker {
  symbol: string; // e.g. "BTC"
  pair: string; // e.g. "BTC/USDT"
  binanceSymbol: string; // e.g. "BTCUSDT"
  price: string;
  priceChange: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  timestamp: number;
}

export interface NormalizedKline {
  time: number;
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface NormalizedDepth {
  symbol: string;
  currentPrice: number;
  asks: [number, number, number][]; // [price, amount, cumulative]
  bids: [number, number, number][]; // [price, amount, cumulative]
}

export class BinancePublicMarketDataProvider {
  private static ws: any = null;
  private static isConnecting = false;
  private static reconnectTimer: NodeJS.Timeout | null = null;
  private static pingInterval: NodeJS.Timeout | null = null;
  private static onTickerCallback: ((ticker: NormalizedTicker) => void) | null = null;
  private static onStatusCallback: ((status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void) | null = null;

  // Supported base assets mapped to Binance USDT pairs
  public static readonly SUPPORTED_PAIRS: Record<string, string> = {
    BTC: 'BTCUSDT',
    ETH: 'ETHUSDT',
    BNB: 'BNBUSDT',
    SOL: 'SOLUSDT',
    ADA: 'ADAUSDT',
    DOT: 'DOTUSDT',
    AVAX: 'AVAXUSDT',
  };

  public static normalizeToBinanceSymbol(symbol: string): string | null {
    const clean = symbol.toUpperCase().replace('/USDT', '').replace('USDT', '').trim();
    return this.SUPPORTED_PAIRS[clean] || null;
  }

  public static denormalizeBinanceSymbol(binanceSymbol: string): string | null {
    const upper = binanceSymbol.toUpperCase();
    for (const [base, pair] of Object.entries(this.SUPPORTED_PAIRS)) {
      if (pair === upper) return base;
    }
    return null;
  }

  public static validateTicker(data: any): NormalizedTicker | null {
    try {
      if (!data) return null;
      const binanceSymbol = String(data.symbol || data.s || '').toUpperCase();
      const baseSymbol = this.denormalizeBinanceSymbol(binanceSymbol);
      if (!baseSymbol) return null;

      const priceRaw = data.lastPrice || data.c || data.price;
      const priceNum = parseFloat(priceRaw);
      if (isNaN(priceNum) || priceNum <= 0) return null;

      const price = priceNum.toFixed(2);
      const priceChangePercentNum = parseFloat(data.priceChangePercent || data.P || '0');
      const priceChangePercent = isNaN(priceChangePercentNum) ? '0.00' : priceChangePercentNum.toFixed(2);
      const priceChange = (data.priceChange || data.p || '0').toString();

      const highPrice = parseFloat(data.highPrice || data.h || price).toFixed(2);
      const lowPrice = parseFloat(data.lowPrice || data.l || price).toFixed(2);
      const volume = parseFloat(data.volume || data.v || '0').toFixed(2);
      const timestamp = Number(data.closeTime || data.E || Date.now());

      return {
        symbol: baseSymbol,
        pair: `${baseSymbol}/USDT`,
        binanceSymbol,
        price,
        priceChange,
        priceChangePercent,
        highPrice,
        lowPrice,
        volume,
        timestamp,
      };
    } catch {
      return null;
    }
  }

  public static async fetch24hrTickers(): Promise<NormalizedTicker[]> {
    const endpoints = [
      `${config.BINANCE_REST_BASE}/ticker/24hr`,
      `${config.BINANCE_REST_FALLBACK}/ticker/24hr`,
    ];

    for (const url of endpoints) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) continue;
        const data = await res.json();
        if (!Array.isArray(data)) continue;

        const results: NormalizedTicker[] = [];
        for (const item of data) {
          const validated = this.validateTicker(item);
          if (validated) results.push(validated);
        }
        if (results.length > 0) return results;
      } catch (err) {
        logger.warn({ url, err: String(err) }, 'Binance REST ticker fetch attempt failed, trying fallback');
      }
    }
    return [];
  }

  public static mapTimeframeToBinanceInterval(timeframe: string): { interval: string; limit: number; bucketMs: number } {
    const tf = (timeframe || '15m').toLowerCase();
    switch (tf) {
      case '1h':
        return { interval: '1m', limit: 60, bucketMs: 60 * 1000 };
      case '4h':
        return { interval: '5m', limit: 48, bucketMs: 5 * 60 * 1000 };
      case '24h':
        return { interval: '15m', limit: 96, bucketMs: 15 * 60 * 1000 };
      case '7d':
        return { interval: '1h', limit: 168, bucketMs: 60 * 60 * 1000 };
      case '30d':
        return { interval: '4h', limit: 180, bucketMs: 4 * 3600 * 1000 };
      case '1m':
        return { interval: '1m', limit: 120, bucketMs: 60 * 1000 };
      case '3m':
        return { interval: '3m', limit: 100, bucketMs: 3 * 60 * 1000 };
      case '5m':
        return { interval: '5m', limit: 100, bucketMs: 5 * 60 * 1000 };
      case '15m':
        return { interval: '15m', limit: 96, bucketMs: 15 * 60 * 1000 };
      case '30m':
        return { interval: '30m', limit: 96, bucketMs: 30 * 60 * 1000 };
      case '2h':
        return { interval: '2h', limit: 72, bucketMs: 2 * 3600 * 1000 };
      case '6h':
        return { interval: '6h', limit: 60, bucketMs: 6 * 3600 * 1000 };
      case '12h':
        return { interval: '12h', limit: 60, bucketMs: 12 * 3600 * 1000 };
      case '1d':
        return { interval: '1d', limit: 60, bucketMs: 24 * 3600 * 1000 };
      case '1w':
        return { interval: '1w', limit: 52, bucketMs: 7 * 24 * 3600 * 1000 };
      case 'all':
      default:
        return { interval: '1d', limit: 365, bucketMs: 24 * 3600 * 1000 };
    }
  }

  public static async fetchKlines(
    symbol: string,
    timeframe: string,
    limitParam?: number,
    endTimeParam?: number
  ): Promise<NormalizedKline[]> {
    const binanceSymbol = this.normalizeToBinanceSymbol(symbol);
    if (!binanceSymbol) return [];

    const { interval, limit: defaultLimit } = this.mapTimeframeToBinanceInterval(timeframe);
    const limit = limitParam || defaultLimit;
    const endParam = endTimeParam ? `&endTime=${endTimeParam}` : '';

    const endpoints = [
      `${config.BINANCE_REST_BASE}/klines?symbol=${binanceSymbol}&interval=${interval}&limit=${limit}${endParam}`,
      `${config.BINANCE_REST_FALLBACK}/klines?symbol=${binanceSymbol}&interval=${interval}&limit=${limit}${endParam}`,
    ];

    for (const url of endpoints) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) continue;
        const rawKlines = await res.json();
        if (!Array.isArray(rawKlines)) continue;

        const klinesMap = new Map<number, NormalizedKline>();
        for (const k of rawKlines) {
          if (!Array.isArray(k) || k.length < 6) continue;
          const openTime = Number(k[0]);
          const rawOpen = parseFloat(k[1]);
          const rawHigh = parseFloat(k[2]);
          const rawLow = parseFloat(k[3]);
          const rawClose = parseFloat(k[4]);
          const rawVolume = parseFloat(k[5]);

          if (
            !isNaN(openTime) &&
            openTime > 0 &&
            !isNaN(rawOpen) &&
            rawOpen > 0 &&
            !isNaN(rawClose) &&
            rawClose > 0
          ) {
            const open = rawOpen;
            const close = rawClose;
            const high = Math.max(open, close, !isNaN(rawHigh) && rawHigh > 0 ? rawHigh : open);
            const low = Math.min(open, close, !isNaN(rawLow) && rawLow > 0 ? rawLow : Math.min(open, close));
            const volume = isNaN(rawVolume) || rawVolume < 0 ? 0 : rawVolume;

            klinesMap.set(openTime, {
              time: openTime,
              timestamp: new Date(openTime).toISOString(),
              open,
              high,
              low,
              close,
              volume,
            });
          }
        }

        const klines = Array.from(klinesMap.values()).sort((a, b) => a.time - b.time);
        if (klines.length > 0) return klines;
      } catch (err) {
        logger.warn({ symbol, url, err: String(err) }, 'Binance klines fetch failed on endpoint');
      }
    }
    return [];
  }

  public static async fetchOrderBook(symbol: string, currentPriceFallback: number): Promise<NormalizedDepth | null> {
    const binanceSymbol = this.normalizeToBinanceSymbol(symbol);
    if (!binanceSymbol) return null;

    const endpoints = [
      `${config.BINANCE_REST_BASE}/depth?symbol=${binanceSymbol}&limit=10`,
      `${config.BINANCE_REST_FALLBACK}/depth?symbol=${binanceSymbol}&limit=10`,
    ];

    for (const url of endpoints) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) continue;
        const data = await res.json();
        if (!data || !Array.isArray(data.bids) || !Array.isArray(data.asks)) continue;

        const asks: [number, number, number][] = [];
        let cumAsk = 0;
        for (const [pStr, aStr] of data.asks.slice(0, 8)) {
          const price = parseFloat(pStr);
          const amount = parseFloat(aStr);
          if (!isNaN(price) && !isNaN(amount)) {
            cumAsk += amount;
            asks.push([price, amount, parseFloat(cumAsk.toFixed(4))]);
          }
        }

        const bids: [number, number, number][] = [];
        let cumBid = 0;
        for (const [pStr, aStr] of data.bids.slice(0, 8)) {
          const price = parseFloat(pStr);
          const amount = parseFloat(aStr);
          if (!isNaN(price) && !isNaN(amount)) {
            cumBid += amount;
            bids.push([price, amount, parseFloat(cumBid.toFixed(4))]);
          }
        }

        const currentPrice = bids.length > 0 ? bids[0][0] : currentPriceFallback;

        return {
          symbol: symbol.toUpperCase(),
          currentPrice,
          asks: asks.reverse(), // Highest ask on top
          bids, // Highest bid on top
        };
      } catch (err) {
        logger.warn({ symbol, url, err: String(err) }, 'Binance depth fetch failed on endpoint');
      }
    }
    return null;
  }

  public static startWebSocketStream(
    onTicker: (ticker: NormalizedTicker) => void,
    onStatusChange: (status: 'LIVE' | 'CONNECTING' | 'STALE' | 'OFFLINE') => void
  ) {
    this.onTickerCallback = onTicker;
    this.onStatusCallback = onStatusChange;

    this.connectWebSocket();
  }

  private static connectWebSocket() {
    if (this.isConnecting || (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1))) {
      return;
    }

    this.isConnecting = true;
    this.onStatusCallback?.('CONNECTING');

    // Subscribe to all supported tickers in combined stream format
    const streams = Object.values(this.SUPPORTED_PAIRS)
      .map((p) => `${p.toLowerCase()}@ticker`)
      .join('/');
    const wsUrl = `${config.BINANCE_WS_BASE}/${streams}`;

    logger.info({ wsUrl }, 'Connecting to Binance public WebSocket stream');

    try {
      if (typeof WebSocket === 'undefined') {
        logger.warn('Global WebSocket unavailable, running in REST polling mode');
        this.isConnecting = false;
        this.onStatusCallback?.('LIVE');
        return;
      }

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnecting = false;
        logger.info('Connected to Binance public WebSocket market stream');
        this.onStatusCallback?.('LIVE');

        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }

        // Heartbeat ping every 30s
        if (this.pingInterval) clearInterval(this.pingInterval);
        this.pingInterval = setInterval(() => {
          if (this.ws && this.ws.readyState === 1 && typeof this.ws.ping === 'function') {
            this.ws.ping();
          }
        }, 30000);
      };

      this.ws.onmessage = (event: any) => {
        try {
          const raw = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          const tickerData = raw.data || raw;
          const validated = this.validateTicker(tickerData);
          if (validated && this.onTickerCallback) {
            this.onTickerCallback(validated);
          }
        } catch (err) {
          logger.warn({ err }, 'Failed to parse Binance WebSocket message');
        }
      };

      this.ws.onerror = (err: any) => {
        logger.warn({ err: String(err) }, 'Binance WebSocket error encountered');
      };

      this.ws.onclose = () => {
        this.isConnecting = false;
        logger.warn('Binance WebSocket closed, scheduling auto-reconnect');
        this.onStatusCallback?.('CONNECTING');
        this.scheduleReconnect();
      };
    } catch (err) {
      this.isConnecting = false;
      logger.error({ err }, 'Exception creating Binance WebSocket client');
      this.scheduleReconnect();
    }
  }

  private static scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWebSocket();
    }, 5000);
  }

  public static stop() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}
