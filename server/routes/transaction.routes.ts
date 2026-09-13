import { Router, Response, NextFunction } from 'express';
import { TransactionService } from '../services/transaction.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth);

// GET /api/transactions
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? Math.min(parseInt(req.query.limit as string, 10), 100) : 20;
    const type = req.query.type as string | undefined;

    const result = await TransactionService.listUserTransactions(req.user!.id, page, limit, type);
    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

export const transactionRoutes = router;
