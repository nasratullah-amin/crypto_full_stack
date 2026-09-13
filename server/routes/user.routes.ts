import { Router, Response, NextFunction } from 'express';
import { UserService } from '../services/user.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { UpdateProfileSchema, ChangePasswordSchema } from '../validators/user.validator.ts';

const router = Router();

router.use(requireAuth);

// GET /api/user/me
router.get('/me', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const profile = await UserService.getProfile(req.user!.id);
    return ApiResponse.success(res, { profile });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/user/profile
router.patch('/profile', validateBody(UpdateProfileSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const updated = await UserService.updateProfile(req.user!.id, req.body.name);
    return ApiResponse.success(res, { user: updated });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/user/password
router.patch('/password', validateBody(ChangePasswordSchema), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    await UserService.changePassword(req.user!.id, req.body.currentPassword, req.body.newPassword);
    return ApiResponse.success(res, { message: 'Password changed successfully' });
  } catch (err) {
    next(err);
  }
});

export const userRoutes = router;
