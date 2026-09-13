import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: 3000,
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/secure_exchange?schema=public',
  JWT_SECRET: process.env.JWT_SECRET || 'dev_super_secret_jwt_key_secure_exchange_simulator_2026_x991',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  COOKIE_NAME: 'auth_token',
  COOKIE_SECRET: process.env.COOKIE_SECRET || 'dev_cookie_secret_secure_exchange_2026',
  COOKIE_SECURE: process.env.NODE_ENV === 'production',
  COOKIE_SAME_SITE: (process.env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax' | 'strict',
  CORS_ORIGIN: process.env.CORS_ORIGIN || true,
  TRADING_FEE_RATE: process.env.TRADING_FEE_RATE || '0.001', // 0.1% standard fee
  MARKET_SIM_INTERVAL_MS: parseInt(process.env.MARKET_SIM_INTERVAL_MS || '5000', 10),
  MARKET_SIM_VOLATILITY: parseFloat(process.env.MARKET_SIM_VOLATILITY || '0.008'), // 0.8% max step
  MARKET_DATA_MAX_AGE_MS: parseInt(process.env.MARKET_DATA_MAX_AGE_MS || '30000', 10), // 30s max staleness
  BINANCE_REST_BASE: process.env.BINANCE_REST_BASE || 'https://api.binance.us/api/v3',
  BINANCE_REST_FALLBACK: process.env.BINANCE_REST_FALLBACK || 'https://data-api.binance.vision/api/v3',
  BINANCE_WS_BASE: process.env.BINANCE_WS_BASE || 'wss://stream.binance.us:9443/ws',
  MAX_DEPOSIT_LIMIT: process.env.MAX_DEPOSIT_LIMIT || '1000000.00',
  QUOTE_ASSET_SYMBOL: 'USDT',
};
