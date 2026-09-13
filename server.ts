import path from 'path';
import { createApp } from './server/app.ts';
import { connectDB, disconnectDB } from './server/db/prisma.ts';
import { seedDatabase } from './server/seed.ts';
import { MarketService } from './server/services/market.service.ts';
import { errorHandler } from './server/middleware/error.ts';
import { logger } from './server/logger.ts';
import { config } from './server/config.ts';

async function startServer() {
  const app = createApp();
  const PORT = config.PORT;

  try {
    // 1. Connect Database & Run Initial Seed
    await connectDB();
    await seedDatabase();
    await MarketService.initializeMarket();
    MarketService.startSimulation();

    // 2. Vite Middleware or Static Assets
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      const express = (await import('express')).default;
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    // 3. Mount error handlers
    app.use(errorHandler);

    const server = app.listen(PORT, '0.0.0.0', () => {
      logger.info(`Secure Crypto Exchange Simulator running on http://0.0.0.0:${PORT}`);
    });

    // Graceful shutdown handling
    const shutdown = async () => {
      logger.info('Shutting down server gracefully...');
      MarketService.stopSimulation();
      server.close();
      await disconnectDB();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    logger.error({ err: error }, 'Failed to start server');
    process.exit(1);
  }
}

startServer();
