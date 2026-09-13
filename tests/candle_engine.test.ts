import { describe, it, expect, beforeEach } from 'vitest';
import { CandleEngine, SUPPORTED_TIMEFRAMES } from '../server/services/market/candle.engine.ts';
import { SimulatedMarketProvider } from '../server/services/market/simulated.provider.ts';
import { NormalizedKline } from '../server/services/market/provider.interface.ts';

describe('Live Candlestick Engine & Multi-Timeframe Aggregator', () => {
  const baseTime = Math.floor(1718000000000 / 60000) * 60000; // Exact minute boundary

  beforeEach(() => {
    CandleEngine.clear();

    // Generate 120 minutes of test 1m candles
    const sampleCandles: NormalizedKline[] = [];
    let price = 50000;

    for (let i = 0; i < 120; i++) {
      const t = baseTime + i * 60000;
      const open = price;
      const change = (Math.sin(i) * 50);
      const close = open + change;
      const high = Math.max(open, close) + Math.abs(Math.cos(i) * 20);
      const low = Math.min(open, close) - Math.abs(Math.sin(i) * 15);
      const volume = 10 + i * 0.5;

      sampleCandles.push({
        time: t,
        timestamp: new Date(t).toISOString(),
        open,
        high,
        low,
        close,
        volume,
      });

      price = close;
    }

    CandleEngine.seed1mCandles('TEST', sampleCandles);
  });

  it('should enforce strict OHLC mathematical invariants on any candle', () => {
    const invalid: NormalizedKline = {
      time: baseTime,
      timestamp: new Date(baseTime).toISOString(),
      open: 100,
      high: 80, // Invalid: high < open
      low: 110, // Invalid: low > open
      close: 95,
      volume: -5, // Invalid: negative volume
    };

    const sanitized = CandleEngine.sanitizeKline(invalid);
    expect(sanitized.high).toBeGreaterThanOrEqual(sanitized.open);
    expect(sanitized.high).toBeGreaterThanOrEqual(sanitized.close);
    expect(sanitized.low).toBeLessThanOrEqual(sanitized.open);
    expect(sanitized.low).toBeLessThanOrEqual(sanitized.close);
    expect(sanitized.low).toBeGreaterThan(0);
    expect(sanitized.volume).toBeGreaterThanOrEqual(0);
  });

  it('should continuously update active live candle with price ticks', () => {
    const nowMinute = baseTime + 119 * 60000; // Last seeded minute

    // Initial tick within current minute
    const tick1 = CandleEngine.ingestTick('TEST', 50120, 1.5, nowMinute + 10000);
    expect(tick1.updatedActive.close).toBe(50120);
    expect(tick1.updatedActive.high).toBeGreaterThanOrEqual(50120);
    expect(tick1.updatedActive.low).toBeLessThanOrEqual(50120);

    // Higher tick within same minute
    const tick2 = CandleEngine.ingestTick('TEST', 50350, 2.0, nowMinute + 25000);
    expect(tick2.updatedActive.close).toBe(50350);
    expect(tick2.updatedActive.high).toBeGreaterThanOrEqual(50350);

    // Lower tick within same minute
    const tick3 = CandleEngine.ingestTick('TEST', 49950, 0.8, nowMinute + 40000);
    expect(tick3.updatedActive.close).toBe(49950);
    expect(tick3.updatedActive.low).toBeLessThanOrEqual(49950);
    expect(tick3.updatedActive.volume).toBeGreaterThan(4);
  });

  it('should finalize candle and begin new one upon crossing minute interval', () => {
    const currentMinute = baseTime + 119 * 60000;
    const nextMinute = currentMinute + 60000;

    // Set closing price of current minute
    CandleEngine.ingestTick('TEST', 50200, 1.0, currentMinute + 50000);

    // Tick arrives in next minute bucket
    const result = CandleEngine.ingestTick('TEST', 50250, 1.2, nextMinute + 5000);

    expect(result.finalizedCandle).toBeDefined();
    expect(result.finalizedCandle?.time).toBe(currentMinute);
    expect(result.finalizedCandle?.close).toBe(50200);

    // New active candle starts with continuous open
    expect(result.updatedActive.time).toBe(nextMinute);
    expect(result.updatedActive.open).toBe(50200);
    expect(result.updatedActive.close).toBe(50250);
  });

  it('should accurately aggregate 1m candles into 5m timeframe preserving OHLC rules', () => {
    const candles5m = CandleEngine.aggregateCandles('TEST', '5m');
    expect(candles5m.length).toBeGreaterThan(0);

    // Check that interval between consecutive candles is 5 minutes (300,000 ms)
    for (let i = 1; i < candles5m.length; i++) {
      expect(candles5m[i].time - candles5m[i - 1].time).toBe(300000);
    }

    // Check OHLC consistency for each candle
    for (const c of candles5m) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      expect(c.low).toBeGreaterThan(0);
      expect(c.volume).toBeGreaterThan(0);
    }
  });

  it('should accurately aggregate into 15m, 30m, 1h, 4h, and 1d timeframes', () => {
    for (const tf of ['15m', '30m', '1h', '4h', '1d']) {
      const candles = CandleEngine.aggregateCandles('TEST', tf);
      expect(candles.length).toBeGreaterThan(0);
      const first = candles[0];
      expect(first.high).toBeGreaterThanOrEqual(first.open);
      expect(first.high).toBeGreaterThanOrEqual(first.close);
      expect(first.low).toBeLessThanOrEqual(first.open);
      expect(first.low).toBeLessThanOrEqual(first.close);
    }
  });
});

describe('SimulatedMarketProvider Quantitative Engine', () => {
  it('should initialize and produce realistic market tickers and order books', async () => {
    const provider = new SimulatedMarketProvider();
    await provider.initialize();

    expect(provider.isLiveExternal).toBe(false);
    expect(provider.getStatus()).toBe('LIVE');

    const tickers = await provider.fetch24hrTickers();
    expect(tickers.length).toBeGreaterThanOrEqual(6);

    const btcTicker = tickers.find((t) => t.symbol === 'BTC');
    expect(btcTicker).toBeDefined();
    expect(parseFloat(btcTicker!.price)).toBeGreaterThan(20000);
    expect(parseFloat(btcTicker!.highPrice)).toBeGreaterThanOrEqual(parseFloat(btcTicker!.price));
    expect(parseFloat(btcTicker!.lowPrice)).toBeLessThanOrEqual(parseFloat(btcTicker!.price));
    expect(parseFloat(btcTicker!.volume)).toBeGreaterThan(0);

    // Test order book depth
    const orderBook = await provider.fetchOrderBook('BTC', parseFloat(btcTicker!.price));
    expect(orderBook.asks.length).toBe(8);
    expect(orderBook.bids.length).toBe(8);

    // Asks should be higher than current price
    for (const [askPrice] of orderBook.asks) {
      expect(askPrice).toBeGreaterThan(orderBook.currentPrice);
    }

    // Bids should be lower than current price
    for (const [bidPrice] of orderBook.bids) {
      expect(bidPrice).toBeLessThan(orderBook.currentPrice);
    }

    provider.stop();
  });
});
