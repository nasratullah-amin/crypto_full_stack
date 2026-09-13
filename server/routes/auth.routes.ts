import { Router, Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.ts';
import { ApiResponse } from '../utils/response.ts';
import { validateBody } from '../middleware/validate.ts';
import { RegisterSchema, LoginSchema } from '../validators/auth.validator.ts';
import { authLimiter } from '../middleware/security.ts';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.ts';
import { config } from '../config.ts';

const router = Router();

// POST /api/auth/register
router.post('/register', authLimiter, validateBody(RegisterSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name } = req.body;
    const result = await AuthService.register(email, password, name);

    res.cookie(config.COOKIE_NAME, result.token, {
      httpOnly: true,
      secure: config.COOKIE_SECURE,
      sameSite: config.COOKIE_SAME_SITE,
      maxAge: 24 * 60 * 60 * 1000,
    });

    return ApiResponse.success(res, result, undefined, 201);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, validateBody(LoginSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    const result = await AuthService.login(email, password);

    res.cookie(config.COOKIE_NAME, result.token, {
      httpOnly: true,
      secure: config.COOKIE_SECURE,
      sameSite: config.COOKIE_SAME_SITE,
      maxAge: 24 * 60 * 60 * 1000,
    });

    return ApiResponse.success(res, result);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req: Request, res: Response) => {
  res.clearCookie(config.COOKIE_NAME, {
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: config.COOKIE_SAME_SITE,
  });
  return ApiResponse.success(res, { message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  return ApiResponse.success(res, { user: req.user });
});

export const authRoutes = router;
