import { Router, Response, NextFunction } from 'express';
import { AdminService } from '../services/admin.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';
import { requireAdmin } from '../middleware/admin.ts';
import { validateBody, validateQuery } from '../middleware/validate.ts';
import { UpdateUserStatusSchema, UpdateAssetStatusSchema, AdminQuerySchema } from '../validators/admin.validator.ts';

const router = Router();

// Protect all admin routes with authentication AND admin role enforcement
router.use(requireAuth);
router.use(requireAdmin);

// GET /api/admin/users
router.get(
  '/users',
  validateQuery(AdminQuerySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const query = req.query as any;
      const result = await AdminService.getUsers(query.page, query.limit, query.search);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/admin/users/:id/status
router.patch(
  '/users/:id/status',
  validateBody(UpdateUserStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AdminService.updateUserStatus(
        req.params.id,
        req.body.status,
        req.user!.id
      );
      return ApiResponse.success(res, { user: updated });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/assets
router.get('/assets', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const assets = await AdminService.getAssets();
    return ApiResponse.success(res, { assets });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/assets/:id/status
router.patch(
  '/assets/:id/status',
  validateBody(UpdateAssetStatusSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AdminService.updateAssetStatus(req.params.id, req.body.isTradable);
      return ApiResponse.success(res, { asset: updated });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/transactions
router.get(
  '/transactions',
  validateQuery(AdminQuerySchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const query = req.query as any;
      const result = await AdminService.getTransactions(query.page, query.limit, query.type, query.status);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/stats
router.get('/stats', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const stats = await AdminService.getStats();
    return ApiResponse.success(res, stats);
  } catch (err) {
    next(err);
  }
});

export const adminRoutes = router;
