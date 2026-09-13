import { Response } from 'express';

export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public details?: any;

  constructor(code: string, message: string, statusCode: number = 400, details?: any) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ApiResponse {
  static success<T>(res: Response, data: T, meta?: any, statusCode: number = 200) {
    return res.status(statusCode).json({
      success: true,
      data,
      ...(meta ? { meta } : {}),
    });
  }

  static error(res: Response, code: string, message: string, statusCode: number = 400, details?: any) {
    return res.status(statusCode).json({
      success: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    });
  }
}
