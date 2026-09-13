import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ApiResponse } from '../utils/response.ts';

export function validateBody(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): any => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const issues = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return ApiResponse.error(res, 'VALIDATION_ERROR', 'Invalid request parameters', 400, issues);
      }
      return ApiResponse.error(res, 'VALIDATION_ERROR', 'Malformed request payload', 400);
    }
  };
}

export function validateQuery(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): any => {
    try {
      req.query = schema.parse(req.query) as any;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const issues = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return ApiResponse.error(res, 'VALIDATION_ERROR', 'Invalid query parameters', 400, issues);
      }
      return ApiResponse.error(res, 'VALIDATION_ERROR', 'Malformed query parameters', 400);
    }
  };
}

export function validateParams(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): any => {
    try {
      req.params = schema.parse(req.params) as any;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const issues = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return ApiResponse.error(res, 'VALIDATION_ERROR', 'Invalid path parameters', 400, issues);
      }
      return ApiResponse.error(res, 'VALIDATION_ERROR', 'Malformed path parameters', 400);
    }
  };
}
