import { AppError } from './AppError';
import { sanitizeForLog } from './sanitizeForLog';

/**
 * Central error reporting hook. Extend with Sentry/Bugsnag in production.
 * Never logs raw tokens or passwords.
 */
export function reportError(error: unknown, context?: Record<string, unknown>): void {
  if (__DEV__) {
    const payload = {
      error: AppError.isAppError(error)
        ? {
            name: error.name,
            message: error.message,
            code: error.code,
            statusCode: error.statusCode,
          }
        : sanitizeForLog(error),
      context: context ? sanitizeForLog(context) : undefined,
    };
    console.warn('[AppError]', JSON.stringify(payload, null, 2));
  }
}
