import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { helmetMiddleware, corsMiddleware, apiLimiter } from './middleware/security.ts';
import { errorHandler, notFoundHandler } from './middleware/error.ts';
import { authRoutes } from './routes/auth.routes.ts';
import { userRoutes } from './routes/user.routes.ts';
import { assetRoutes } from './routes/asset.routes.ts';
import { marketRoutes } from './routes/market.routes.ts';
import { walletRoutes } from './routes/wallet.routes.ts';
import { tradeRoutes } from './routes/trade.routes.ts';
import { transactionRoutes } from './routes/transaction.routes.ts';
import { portfolioRoutes } from './routes/portfolio.routes.ts';
import { positionRoutes } from './routes/position.routes.ts';
import { notificationRoutes } from './routes/notification.routes.ts';
import { adminRoutes } from './routes/admin.routes.ts';
import { ApiResponse } from './utils/response.ts';

export function createApp(): Express {
  const app = express();

  // Trust proxy for Cloud Run / reverse proxies (prevents express-rate-limit validation errors)
  app.set('trust proxy', 1);

  // Basic security and parsing middlewares
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Global rate limiter for general API routes
  app.use('/api', apiLimiter);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    return ApiResponse.success(res, {
      status: 'healthy',
      service: 'secure-crypto-exchange-simulator',
      simulated: true,
      timestamp: new Date().toISOString(),
    });
  });

  // Mount API modules
  app.use('/api/auth', authRoutes);
  app.use('/api/user', userRoutes);
  app.use('/api/assets', assetRoutes);
  app.use('/api/markets', marketRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/trade', tradeRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/portfolio', portfolioRoutes);
  app.use('/api/positions', positionRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  // Central error handler
  app.use(errorHandler);

  return app;
}
