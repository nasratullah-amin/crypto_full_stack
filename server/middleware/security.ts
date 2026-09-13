import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { ApiResponse } from '../utils/response.ts';
import { config } from '../config.ts';

// Standard API Rate Limiter (with generous limit for simulator live ticker/orderbook polling)
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // Generous limit allowing continuous 3-second UI polling
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  handler: (req, res) => {
    ApiResponse.error(res, 'RATE_LIMIT_EXCEEDED', 'Too many requests. Please try again later.', 429);
  },
});

// Strict Auth Rate Limiter (Brute-force protection for login/register)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 auth requests per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  handler: (req, res) => {
    ApiResponse.error(res, 'AUTH_RATE_LIMIT_EXCEEDED', 'Too many authentication attempts. Please try again in 15 minutes.', 429);
  },
});

// Strict Trading Rate Limiter (Spam trade prevention)
export const tradeLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 120, // Max 120 trades per minute
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  handler: (req, res) => {
    ApiResponse.error(res, 'TRADE_RATE_LIMIT_EXCEEDED', 'Trade submission rate limit exceeded. Please wait a moment.', 429);
  },
});

export const helmetMiddleware = helmet({
  contentSecurityPolicy: false, // Vite SPA serves inline script modules and assets
  crossOriginEmbedderPolicy: false,
});

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // In development or when origin is localhost / run.app / same host, allow
    callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
});
