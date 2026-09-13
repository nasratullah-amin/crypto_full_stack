import { Request, Response, NextFunction } from 'express';
import { JwtUtil, JwtPayload } from '../utils/jwt.ts';
import { ApiResponse } from '../utils/response.ts';
import { prisma } from '../db/prisma.ts';
import { config } from '../config.ts';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
    status: string;
  };
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<any> {
  try {
    let token: string | undefined;

    // Check HttpOnly cookie first
    if (req.cookies && req.cookies[config.COOKIE_NAME]) {
      token = req.cookies[config.COOKIE_NAME];
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return ApiResponse.error(res, 'UNAUTHORIZED', 'Authentication token required. Please log in.', 401);
    }

    let payload: JwtPayload;
    try {
      payload = JwtUtil.verifyToken(token);
    } catch {
      return ApiResponse.error(res, 'INVALID_TOKEN', 'Session has expired or token is invalid. Please log in again.', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user) {
      return ApiResponse.error(res, 'USER_NOT_FOUND', 'User account does not exist.', 401);
    }

    if (user.status === 'SUSPENDED') {
      return ApiResponse.error(res, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Please contact support.', 403);
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    };
    next();
  } catch (error) {
    return ApiResponse.error(res, 'AUTH_ERROR', 'Authentication failed', 401);
  }
}
