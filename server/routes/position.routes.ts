import { Router, Response, NextFunction } from 'express';
import { PositionService } from '../services/position.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

// Protect all position routes with JWT authentication
router.use(requireAuth);

// GET /api/positions - List user positions with live mark price & real-time P&L
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const symbol = req.query.symbol as string | undefined;
    const status = (req.query.status as string) || 'ALL';
    const positions = await PositionService.getUserPositions(req.user!.id, symbol, status);
    return ApiResponse.success(res, { positions });
  } catch (err) {
    next(err);
  }
});

// POST /api/positions - Open a new Long or Short position
router.post('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { symbol, side, quantity, leverage, tpPrice, slPrice, orderType, limitPrice } = req.body;
    const position = await PositionService.openPosition({
      userId: req.user!.id,
      symbol,
      side,
      quantity,
      leverage: leverage ? Number(leverage) : 1,
      tpPrice,
      slPrice,
      orderType,
      limitPrice,
    });
    return ApiResponse.success(res, { position }, 'Position opened successfully', 201);
  } catch (err) {
    next(err);
  }
});

// POST /api/positions/:id/tpsl - Update Take Profit and Stop Loss levels
router.post('/:id/tpsl', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { tpPrice, slPrice } = req.body;
    const updated = await PositionService.updateTPSL({
      userId: req.user!.id,
      positionId: id,
      tpPrice,
      slPrice,
    });
    return ApiResponse.success(res, { position: updated }, 'TP/SL updated successfully');
  } catch (err) {
    next(err);
  }
});

// POST /api/positions/:id/close - Close a position (market full or partial close)
router.post('/:id/close', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { closeQuantity, reason } = req.body;
    const result = await PositionService.closePosition({
      userId: req.user!.id,
      positionId: id,
      closeQuantity,
      reason: reason || 'MANUAL',
    });
    return ApiResponse.success(res, result, 'Position closed successfully');
  } catch (err) {
    next(err);
  }
});

export const positionRoutes = router;
