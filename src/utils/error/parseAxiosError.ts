import axios, { AxiosError } from 'axios';
import { strings } from '../../constants/strings/en';
import { AppError } from './AppError';
import { ErrorCodes } from './errorCodes';

function messageFromPayload(data: unknown): string | undefined {
  if (data == null) return undefined;
  if (typeof data === 'string') return data;
  if (typeof data === 'object' && 'message' in data) {
    const m = (data as { message?: unknown }).message;
    if (typeof m === 'string') return m;
  }
  return undefined;
}

/**
 * Normalizes Axios failures into AppError for consistent UI and logging.
 */
export function parseAxiosError(error: unknown): AppError {
  if (AppError.isAppError(error)) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const ax = error as AxiosError<{ message?: string }>;
    const status = ax.response?.status;
    const bodyMsg = messageFromPayload(ax.response?.data);

    if (ax.code === 'ECONNABORTED' || ax.message?.includes('timeout')) {
      return new AppError(strings.errors.timeout, ErrorCodes.TIMEOUT, {
        statusCode: status,
        cause: error,
      });
    }

    if (!ax.response) {
      return new AppError(
        strings.common.networkUnavailable,
        ErrorCodes.NETWORK,
        { cause: error },
      );
    }

    if (status === 400) {
      return new AppError(
        bodyMsg ?? strings.errors.badRequest,
        ErrorCodes.BAD_REQUEST,
        { statusCode: status, cause: error },
      );
    }
    if (status === 401) {
      return new AppError(
        bodyMsg ?? strings.errors.unauthorized,
        ErrorCodes.UNAUTHORIZED,
        { statusCode: status, cause: error },
      );
    }
    if (status === 403) {
      return new AppError(
        bodyMsg ?? strings.errors.forbidden,
        ErrorCodes.FORBIDDEN,
        { statusCode: status, cause: error },
      );
    }
    if (status === 404) {
      return new AppError(
        bodyMsg ?? strings.errors.notFound,
        ErrorCodes.NOT_FOUND,
        { statusCode: status, cause: error },
      );
    }
    if (status != null && status >= 500) {
      return new AppError(
        bodyMsg ?? strings.errors.serverError,
        ErrorCodes.SERVER,
        { statusCode: status, cause: error },
      );
    }

    return new AppError(
      bodyMsg ?? strings.common.somethingWentWrong,
      ErrorCodes.UNKNOWN,
      { statusCode: status, cause: error },
    );
  }

  if (error instanceof Error) {
    return new AppError(error.message || strings.errors.unknown, ErrorCodes.UNKNOWN, {
      cause: error,
    });
  }

  return new AppError(strings.errors.unknown, ErrorCodes.UNKNOWN, { cause: error });
}
