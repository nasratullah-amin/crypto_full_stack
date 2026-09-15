import { Router, Response, NextFunction } from 'express';
import { TradeService } from '../services/trade.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';
import { tradeLimiter } from '../middleware/security.ts';
import { validateBody, validateQuery } from '../middleware/validate.ts';
import { MarketTradeSchema, TradeHistoryQuerySchema } from '../validators/trade.validator.ts';

const router = Router();

router.use(requireAuth);

// POST /api/trade/execute (or /api/trade/buy, /api/trade/sell)
router.post('/execute', tradeLimiter, validateBody(MarketTradeSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { symbol, side, quantity, orderType, limitPrice } = req.body;
    const result = await TradeService.executeTrade({
      userId: req.user!.id,
      symbol,
      side,
      quantity,
      orderType,
      limitPrice,
    });
    return ApiResponse.success(res, result, undefined, 201);
  } catch (err) {
    next(err);
  }
});

// POST /api/trade/buy
router.post('/buy', tradeLimiter, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { symbol, quantity } = req.body;
    const result = await TradeService.executeTrade({
      userId: req.user!.id,
      symbol,
      side: 'BUY',
      quantity: String(quantity),
    });
    return ApiResponse.success(res, result, undefined, 201);
  } catch (err) {
    next(err);
  }
});

// POST /api/trade/sell
router.post('/sell', tradeLimiter, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { symbol, quantity } = req.body;
    const result = await TradeService.executeTrade({
      userId: req.user!.id,
      symbol,
      side: 'SELL',
      quantity: String(quantity),
    });
    return ApiResponse.success(res, result, undefined, 201);
  } catch (err) {
    next(err);
  }
});

// GET /api/trade/history
router.get('/history', validateQuery(TradeHistoryQuerySchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const query = req.query as any;
    const result = await TradeService.getTradeHistory(req.user!.id, query.page, query.limit);
    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

// GET /api/trade/orders/open
router.get('/orders/open', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const symbol = req.query.symbol as string | undefined;
    const orders = await TradeService.getOpenOrders(req.user!.id, symbol);
    return ApiResponse.success(res, { orders });
  } catch (err) {
    next(err);
  }
});

// POST /api/trade/orders/:id/cancel
router.post('/orders/:id/cancel', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const result = await TradeService.cancelOrder(req.user!.id, req.params.id);
    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

export const tradeRoutes = router;
