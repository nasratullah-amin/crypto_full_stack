import { Router, Response, NextFunction } from 'express';
import { WalletService } from '../services/wallet.service.ts';
import { LedgerService } from '../services/ledger.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody, validateQuery } from '../middleware/validate.ts';
import { DepositSchema, WithdrawSchema, LedgerQuerySchema } from '../validators/wallet.validator.ts';

const router = Router();

router.use(requireAuth);

// GET /api/wallet
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const overview = await WalletService.getWalletOverview(req.user!.id);
    return ApiResponse.success(res, overview);
  } catch (err) {
    next(err);
  }
});

// POST /api/wallet/deposit
router.post('/deposit', validateBody(DepositSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { symbol, amount, notes } = req.body;
    const result = await WalletService.deposit(req.user!.id, symbol, amount, notes);
    return ApiResponse.success(res, result, undefined, 201);
  } catch (err) {
    next(err);
  }
});

// POST /api/wallet/withdraw
router.post('/withdraw', validateBody(WithdrawSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { symbol, amount, destinationAddress } = req.body;
    const result = await WalletService.withdraw(req.user!.id, symbol, amount, destinationAddress);
    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

// GET /api/wallet/ledger
router.get('/ledger', validateQuery(LedgerQuerySchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const query = req.query as any;
    const result = await LedgerService.getLedgerHistory(
      req.user!.id,
      query.page,
      query.limit,
      query.assetSymbol,
      query.referenceType
    );
    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

export const walletRoutes = router;
