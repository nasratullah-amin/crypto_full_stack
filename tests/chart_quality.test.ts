import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, setupTestEnvironment } from './helpers.ts';
import { BinancePublicMarketDataProvider } from '../server/services/binance.provider.ts';
import { MarketDataService } from '../server/services/market-data.service.ts';

describe('Chart Quality, Candlesticks & Timeframe Integrity', () => {
  beforeAll(async () => {
    await setupTestEnvironment();
  });

  it('should map timeframes to precise Binance Kline intervals and limits', () => {
    const tf1h = BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('1h');
    expect(tf1h.interval).toBe('1m');
    expect(tf1h.limit).toBe(60);

    const tf4h = BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('4h');
    expect(tf4h.interval).toBe('5m');
    expect(tf4h.limit).toBe(48);

    const tf24h = BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('24h');
    expect(tf24h.interval).toBe('15m');
    expect(tf24h.limit).toBe(96);

    const tf7d = BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('7d');
    expect(tf7d.interval).toBe('1h');
    expect(tf7d.limit).toBe(168);

    const tf30d = BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('30d');
    expect(tf30d.interval).toBe('4h');
    expect(tf30d.limit).toBe(180);

    const tfall = BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('all');
    expect(tfall.interval).toBe('1d');
    expect(tfall.limit).toBe(365);
  });

  it('should return strictly chronologically sorted, non-overlapping BTC candles for 1H, 4H, and 24H', async () => {
    for (const tf of ['1h', '4h', '24h']) {
      const res = await request(app).get(`/api/markets/BTC/history?timeframe=${tf}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.symbol).toBe('BTC');
      expect(res.body.data.timeframe).toBe(tf);

      const candles = res.body.data.candles;
      const history = res.body.data.history;

      expect(Array.isArray(candles)).toBe(true);
      expect(Array.isArray(history)).toBe(true);

      if (candles.length > 1) {
        for (let i = 0; i < candles.length; i++) {
          const c = candles[i];
          // Check OHLC math validity
          expect(c.open).toBeGreaterThan(0);
          expect(c.close).toBeGreaterThan(0);
          expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
          expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
          expect(c.volume).toBeGreaterThanOrEqual(0);

          if (i > 0) {
            const prev = candles[i - 1];
            // Strictly ascending chronological timestamps (no reversed, no duplicate)
            expect(c.time).toBeGreaterThan(prev.time);
            expect(new Date(c.timestamp).getTime()).toBeGreaterThan(new Date(prev.timestamp).getTime());
          }
        }
      }
    }
  });

  it('should return strictly chronologically sorted, non-overlapping ETH candles for 1H, 4H, and 24H', async () => {
    for (const tf of ['1h', '4h', '24h']) {
      const res = await request(app).get(`/api/markets/ETH/history?timeframe=${tf}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.symbol).toBe('ETH');

      const candles = res.body.data.candles;
      if (candles.length > 1) {
        for (let i = 1; i < candles.length; i++) {
          expect(candles[i].time).toBeGreaterThan(candles[i - 1].time);
        }
      }
    }
  });

  it('should synchronize history line data exactly with candle close prices', async () => {
    const res = await request(app).get('/api/markets/SOL/history?timeframe=24h');
    expect(res.status).toBe(200);
    const { candles, history } = res.body.data;

    expect(candles.length).toBe(history.length);
    for (let i = 0; i < candles.length; i++) {
      expect(history[i].price).toBe(candles[i].close);
      expect(history[i].timestamp).toBe(candles[i].timestamp);
    }
  });
});
