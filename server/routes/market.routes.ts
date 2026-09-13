import { Router, Request, Response, NextFunction } from 'express';
import { MarketService } from '../services/market.service.ts';
import { MarketDataService } from '../services/market-data.service.ts';
import { ApiResponse } from '../utils/response.ts';

const router = Router();

// GET /api/markets
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const markets = await MarketService.getMarketsOverview();
    return ApiResponse.success(res, { markets });
  } catch (err) {
    next(err);
  }
});

// GET /api/markets/status
router.get('/status', (req: Request, res: Response) => {
  const status = MarketService.getMarketStatus();
  return ApiResponse.success(res, status);
});

// GET /api/markets/stream (Server-Sent Events for instant push updates)
router.get('/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  MarketDataService.addSSEClient(res);
});

// GET /api/markets/:symbol/history
router.get('/:symbol/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { symbol } = req.params;
    const timeframe = (req.query.timeframe as string) || '24h';
    const data = await MarketService.getAssetPriceHistory(symbol, timeframe);
    return ApiResponse.success(res, data);
  } catch (err) {
    next(err);
  }
});

// GET /api/markets/:symbol/orderbook
router.get('/:symbol/orderbook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { symbol } = req.params;
    const orderbook = await MarketService.getOrderBook(symbol);
    return ApiResponse.success(res, orderbook);
  } catch (err) {
    next(err);
  }
});

export const marketRoutes = router;
