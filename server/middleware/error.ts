import { Request, Response, NextFunction } from 'express';
import { AppError, ApiResponse } from '../utils/response.ts';
import { logger } from '../logger.ts';

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction): void {
  // Check if response was already committed
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError) {
    logger.warn({ code: err.code, message: err.message, path: req.path }, 'Handled application error');
    ApiResponse.error(res, err.code, err.message, err.statusCode, err.details);
    return;
  }

  // Prisma unique constraint violation error or not found
  if (err?.code === 'P2002') {
    logger.warn({ target: err.meta?.target, path: req.path }, 'Database unique constraint violation');
    ApiResponse.error(res, 'CONFLICT_ERROR', 'A record with this identifier or unique field already exists.', 409);
    return;
  }

  if (err?.code === 'P2025') {
    logger.warn({ message: err.message, path: req.path }, 'Database record not found');
    ApiResponse.error(res, 'NOT_FOUND', 'Requested resource was not found.', 404);
    return;
  }

  // Prisma transaction deadlock / write conflict error
  if (err?.code === 'P2034' || err?.code === 'P2028') {
    logger.warn({ code: err.code, path: req.path }, 'Database transaction write conflict or lock timeout');
    ApiResponse.error(res, 'CONCURRENCY_CONFLICT', 'Transaction conflict detected during concurrent operation. Please retry.', 409);
    return;
  }

  // Unexpected / unhandled server error
  logger.error({
    err: {
      message: err?.message,
      name: err?.name,
      stack: process.env.NODE_ENV !== 'production' ? err?.stack : undefined,
    },
    path: req.path,
    method: req.method,
  }, 'Unhandled internal server error');

  ApiResponse.error(res, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
}

export function notFoundHandler(req: Request, res: Response): void {
  ApiResponse.error(res, 'ROUTE_NOT_FOUND', `Endpoint ${req.method} ${req.path} does not exist.`, 404);
}
