import { Router, Response, NextFunction } from 'express';
import { NotificationService } from '../services/notification.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth);

// GET /api/notifications
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const data = await NotificationService.listUserNotifications(req.user!.id);
    return ApiResponse.success(res, data);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const updated = await NotificationService.markAsRead(req.params.id, req.user!.id);
    return ApiResponse.success(res, { notification: updated });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const result = await NotificationService.markAllAsRead(req.user!.id);
    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

export const notificationRoutes = router;
