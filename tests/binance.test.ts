import { describe, it, expect, beforeEach } from 'vitest';
import { BinancePublicMarketDataProvider } from '../server/services/binance.provider.ts';
import { MarketDataService } from '../server/services/market-data.service.ts';

describe('Binance Public Market Data Provider & Validation', () => {
  it('should normalize standard crypto symbols to Binance USDT pairs', () => {
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('BTC')).toBe('BTCUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('ETH')).toBe('ETHUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('SOL')).toBe('SOLUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('BNB')).toBe('BNBUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('ADA')).toBe('ADAUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('DOT')).toBe('DOTUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('AVAX')).toBe('AVAXUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('BTC/USDT')).toBe('BTCUSDT');
    expect(BinancePublicMarketDataProvider.normalizeToBinanceSymbol('UNKNOWN')).toBeNull();
  });

  it('should denormalize Binance pairs back to base symbols', () => {
    expect(BinancePublicMarketDataProvider.denormalizeBinanceSymbol('BTCUSDT')).toBe('BTC');
    expect(BinancePublicMarketDataProvider.denormalizeBinanceSymbol('ETHUSDT')).toBe('ETH');
    expect(BinancePublicMarketDataProvider.denormalizeBinanceSymbol('SOLUSDT')).toBe('SOL');
    expect(BinancePublicMarketDataProvider.denormalizeBinanceSymbol('BNBUSDT')).toBe('BNB');
  });

  it('should map chart timeframes to accurate Binance kline intervals and limits', () => {
    expect(BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('1h')).toEqual({
      interval: '1m',
      limit: 60,
      bucketMs: 60 * 1000,
    });
    expect(BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('4h')).toEqual({
      interval: '5m',
      limit: 48,
      bucketMs: 5 * 60 * 1000,
    });
    expect(BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('24h')).toEqual({
      interval: '15m',
      limit: 96,
      bucketMs: 15 * 60 * 1000,
    });
    expect(BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('7d')).toEqual({
      interval: '1h',
      limit: 168,
      bucketMs: 60 * 60 * 1000,
    });
    expect(BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('30d')).toEqual({
      interval: '4h',
      limit: 180,
      bucketMs: 4 * 3600 * 1000,
    });
    expect(BinancePublicMarketDataProvider.mapTimeframeToBinanceInterval('all')).toEqual({
      interval: '1d',
      limit: 365,
      bucketMs: 24 * 3600 * 1000,
    });
  });

  it('should validate and sanitize incoming Binance ticker payloads', () => {
    const valid = BinancePublicMarketDataProvider.validateTicker({
      symbol: 'BTCUSDT',
      lastPrice: '67430.50',
      priceChangePercent: '2.45',
      priceChange: '1612.00',
      highPrice: '68000.00',
      lowPrice: '65200.00',
      volume: '12450.32',
      closeTime: 1718000000000,
    });

    expect(valid).not.toBeNull();
    expect(valid?.symbol).toBe('BTC');
    expect(valid?.pair).toBe('BTC/USDT');
    expect(valid?.price).toBe('67430.50');
    expect(valid?.priceChangePercent).toBe('2.45');
    expect(valid?.highPrice).toBe('68000.00');
    expect(valid?.lowPrice).toBe('65200.00');
  });

  it('should reject invalid, negative, or malformed ticker data', () => {
    expect(BinancePublicMarketDataProvider.validateTicker(null)).toBeNull();
    expect(BinancePublicMarketDataProvider.validateTicker({})).toBeNull();
    expect(
      BinancePublicMarketDataProvider.validateTicker({
        symbol: 'BTCUSDT',
        lastPrice: '-500.00', // negative price
      })
    ).toBeNull();
    expect(
      BinancePublicMarketDataProvider.validateTicker({
        symbol: 'BTCUSDT',
        lastPrice: '0.00', // zero price
      })
    ).toBeNull();
    expect(
      BinancePublicMarketDataProvider.validateTicker({
        symbol: 'BTCUSDT',
        lastPrice: 'invalid_price',
      })
    ).toBeNull();
    expect(
      BinancePublicMarketDataProvider.validateTicker({
        symbol: 'UNSUPPORTED_COIN_USDT',
        lastPrice: '100.00',
      })
    ).toBeNull();
  });

  it('should manage real-time ticker ingestion in MarketDataService', () => {
    MarketDataService.handleLiveTicker(
      {
        symbol: 'BTC',
        pair: 'BTC/USDT',
        binanceSymbol: 'BTCUSDT',
        price: '72500.00',
        priceChange: '1200.00',
        priceChangePercent: '1.68',
        highPrice: '73000.00',
        lowPrice: '71000.00',
        volume: '45000.00',
        timestamp: Date.now(),
      },
      false
    );

    const btcPrice = MarketDataService.getCurrentPrice('BTC');
    expect(btcPrice.price).toBe('72500.00');
    expect(btcPrice.isStale).toBe(false);

    const usdtPrice = MarketDataService.getCurrentPrice('USDT');
    expect(usdtPrice.price).toBe('1.00');
    expect(usdtPrice.isStale).toBe(false);

    const status = MarketDataService.getMarketStatus();
    expect(status.status).toBe('LIVE');
    expect(status.assetsTracked).toBeGreaterThan(0);
  });
});
