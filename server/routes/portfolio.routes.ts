import { Router, Response, NextFunction } from 'express';
import { PortfolioService } from '../services/portfolio.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth);

// GET /api/portfolio
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const data = await PortfolioService.getPortfolioMetrics(req.user!.id);
    return ApiResponse.success(res, data);
  } catch (err) {
    next(err);
  }
});

export const portfolioRoutes = router;
