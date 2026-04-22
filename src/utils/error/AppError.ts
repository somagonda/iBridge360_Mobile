import type { ErrorCode } from './errorCodes';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode?: number;
  readonly cause?: unknown;

  constructor(
    message: string,
    code: ErrorCode,
    options?: { statusCode?: number; cause?: unknown },
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = options?.statusCode;
    this.cause = options?.cause;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static isAppError(e: unknown): e is AppError {
    return e instanceof AppError;
  }
}
