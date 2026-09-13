import { NormalizedKline } from './provider.interface.ts';

export interface TimeframeConfig {
  key: string;
  intervalMs: number;
  defaultLimit: number;
  label: string;
}

export const SUPPORTED_TIMEFRAMES: Record<string, TimeframeConfig> = {
  '1m': { key: '1m', intervalMs: 60 * 1000, defaultLimit: 120, label: '1 Minute' },
  '5m': { key: '5m', intervalMs: 5 * 60 * 1000, defaultLimit: 96, label: '5 Minutes' },
  '15m': { key: '15m', intervalMs: 15 * 60 * 1000, defaultLimit: 96, label: '15 Minutes' },
  '30m': { key: '30m', intervalMs: 30 * 60 * 1000, defaultLimit: 96, label: '30 Minutes' },
  '1h': { key: '1h', intervalMs: 60 * 60 * 1000, defaultLimit: 72, label: '1 Hour' },
  '4h': { key: '4h', intervalMs: 4 * 3600 * 1000, defaultLimit: 60, label: '4 Hours' },
  '1d': { key: '1d', intervalMs: 24 * 3600 * 1000, defaultLimit: 60, label: '1 Day' },
  // Backward compatibility aliases
  '24h': { key: '15m', intervalMs: 15 * 60 * 1000, defaultLimit: 96, label: '15 Minutes' },
  '7d': { key: '1h', intervalMs: 60 * 60 * 1000, defaultLimit: 168, label: '1 Hour' },
  '30d': { key: '4h', intervalMs: 4 * 3600 * 1000, defaultLimit: 180, label: '4 Hours' },
  'all': { key: '1d', intervalMs: 24 * 3600 * 1000, defaultLimit: 365, label: '1 Day' },
};

export class CandleEngine {
  // Store rolling 1-minute finalized candles per symbol (up to 2880 = 48 hours)
  private static base1mCandles: Map<string, NormalizedKline[]> = new Map();
  // Store active live forming 1m candle per symbol
  private static active1mCandle: Map<string, NormalizedKline> = new Map();
  private static readonly MAX_1M_BUFFER = 2880;

  public static clear() {
    this.base1mCandles.clear();
    this.active1mCandle.clear();
  }

  /**
   * Initializes or seeds base 1m candles for a symbol.
   */
  public static seed1mCandles(symbol: string, candles: NormalizedKline[]) {
    const sym = symbol.toUpperCase();
    const sanitized = candles
      .filter((c) => c.time > 0 && c.open > 0 && c.close > 0)
      .map((c) => this.sanitizeKline(c))
      .sort((a, b) => a.time - b.time);

    this.base1mCandles.set(sym, sanitized);

    if (sanitized.length > 0) {
      const last = sanitized[sanitized.length - 1];
      this.active1mCandle.set(sym, { ...last });
    } else {
      this.active1mCandle.delete(sym);
    }
  }

  /**
   * Ingest a live price tick and update the continuous live candle.
   * Ensures the OHLC invariants are mathematically strictly preserved:
   * high >= max(open, close), low <= min(open, close)
   */
  public static ingestTick(
    symbol: string,
    price: number,
    volume: number = 0,
    timestamp: number = Date.now()
  ): { updatedActive: NormalizedKline; finalizedCandle?: NormalizedKline } {
    const sym = symbol.toUpperCase();
    if (price <= 0 || isNaN(price)) {
      throw new Error(`Invalid tick price ${price} for ${sym}`);
    }

    const candleMinute = Math.floor(timestamp / 60000) * 60000;
    let active = this.active1mCandle.get(sym);
    let finalizedCandle: NormalizedKline | undefined;

    if (!active) {
      // First tick for symbol
      active = {
        time: candleMinute,
        timestamp: new Date(candleMinute).toISOString(),
        open: price,
        high: price,
        low: price,
        close: price,
        volume: Math.max(0, volume),
      };
      this.active1mCandle.set(sym, active);
    } else if (candleMinute > active.time) {
      // The current minute bucket has completed. Finalize the active candle.
      finalizedCandle = this.sanitizeKline({ ...active });

      let list = this.base1mCandles.get(sym);
      if (!list) {
        list = [];
        this.base1mCandles.set(sym, list);
      }

      // Check if we need to replace or push
      const lastIdx = list.length - 1;
      if (lastIdx >= 0 && list[lastIdx].time === finalizedCandle.time) {
        list[lastIdx] = finalizedCandle;
      } else {
        list.push(finalizedCandle);
      }

      // Maintain buffer limit
      if (list.length > this.MAX_1M_BUFFER) {
        list.splice(0, list.length - this.MAX_1M_BUFFER);
      }

      // Start new active 1m candle
      // Continuity rule: open of new candle connects to previous close
      const openPrice = active.close;
      active = {
        time: candleMinute,
        timestamp: new Date(candleMinute).toISOString(),
        open: openPrice,
        high: Math.max(openPrice, price),
        low: Math.min(openPrice, price),
        close: price,
        volume: Math.max(0, volume),
      };
      this.active1mCandle.set(sym, active);
    } else if (candleMinute === active.time) {
      // Update the forming candle in-place
      active.close = price;
      active.high = Math.max(active.high, price);
      active.low = Math.min(active.low, price);
      active.volume += Math.max(0, volume);
    }

    // Mathematical guarantee
    this.sanitizeKline(active);

    return { updatedActive: active, finalizedCandle };
  }

  /**
   * Aggregate 1m base candles into any target timeframe (1m, 5m, 15m, 30m, 1h, 4h, 1d)
   * Strictly preserves:
   * OPEN = first candle open
   * HIGH = max high
   * LOW = min low
   * CLOSE = final candle close
   * VOLUME = sum of volumes
   */
  public static aggregateCandles(
    symbol: string,
    timeframe: string = '15m',
    limit?: number
  ): NormalizedKline[] {
    const sym = symbol.toUpperCase();
    const tfConfig = SUPPORTED_TIMEFRAMES[timeframe.toLowerCase()] || SUPPORTED_TIMEFRAMES['15m'];
    const bucketMs = tfConfig.intervalMs;
    const maxLimit = limit || tfConfig.defaultLimit;

    const baseList = this.base1mCandles.get(sym) || [];
    const active = this.active1mCandle.get(sym);

    // Combine base finalized candles + currently forming 1m candle
    const all1m: NormalizedKline[] = [...baseList];
    if (active) {
      const last = all1m[all1m.length - 1];
      if (last && last.time === active.time) {
        all1m[all1m.length - 1] = active;
      } else {
        all1m.push(active);
      }
    }

    if (all1m.length === 0) return [];

    // If target timeframe is 1m, return directly sliced to limit
    if (bucketMs === 60000) {
      return all1m.slice(-maxLimit).map((c) => this.sanitizeKline(c));
    }

    // Group 1m candles into timeframe buckets
    const bucketMap = new Map<number, NormalizedKline[]>();
    for (const c of all1m) {
      const bucketTime = Math.floor(c.time / bucketMs) * bucketMs;
      let bucket = bucketMap.get(bucketTime);
      if (!bucket) {
        bucket = [];
        bucketMap.set(bucketTime, bucket);
      }
      bucket.push(c);
    }

    const aggregated: NormalizedKline[] = [];
    for (const [bucketTime, candles] of bucketMap.entries()) {
      if (candles.length === 0) continue;

      // Sort candles within bucket just in case
      candles.sort((a, b) => a.time - b.time);

      const open = candles[0].open;
      const close = candles[candles.length - 1].close;
      let high = candles[0].high;
      let low = candles[0].low;
      let volume = 0;

      for (const c of candles) {
        if (c.high > high) high = c.high;
        if (c.low < low) low = c.low;
        volume += c.volume || 0;
      }

      aggregated.push(
        this.sanitizeKline({
          time: bucketTime,
          timestamp: new Date(bucketTime).toISOString(),
          open,
          high: Math.max(high, open, close),
          low: Math.min(low, open, close),
          close,
          volume: parseFloat(volume.toFixed(4)),
        })
      );
    }

    // Sort ascending by time
    aggregated.sort((a, b) => a.time - b.time);

    return aggregated.slice(-maxLimit);
  }

  /**
   * Get the current active forming candle for a given timeframe
   */
  public static getActiveCandle(symbol: string, timeframe: string = '15m'): NormalizedKline | null {
    const aggregated = this.aggregateCandles(symbol, timeframe, 1);
    return aggregated.length > 0 ? aggregated[aggregated.length - 1] : null;
  }

  /**
   * Sanitizes and enforces the mathematical invariant of a candlestick:
   * high >= max(open, close)
   * low <= min(open, close)
   * low > 0
   */
  public static sanitizeKline(kline: NormalizedKline): NormalizedKline {
    kline.open = Number(kline.open) || 1;
    kline.close = Number(kline.close) || 1;
    kline.high = Math.max(kline.open, kline.close, Number(kline.high) || kline.open);
    const calculatedLow = Math.min(kline.open, kline.close, Number(kline.low) || kline.open);
    kline.low = calculatedLow > 0 ? calculatedLow : Math.min(kline.open, kline.close);
    kline.volume = Math.max(0, Number(kline.volume) || 0);
    return kline;
  }
}
