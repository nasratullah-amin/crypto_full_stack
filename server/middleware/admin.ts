import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth.ts';
import { ApiResponse } from '../utils/response.ts';

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): any {
  if (!req.user) {
    return ApiResponse.error(res, 'UNAUTHORIZED', 'Authentication required.', 401);
  }

  if (req.user.role !== 'ADMIN') {
    return ApiResponse.error(res, 'FORBIDDEN', 'Access denied. Administrator privileges required.', 403);
  }

  next();
}
