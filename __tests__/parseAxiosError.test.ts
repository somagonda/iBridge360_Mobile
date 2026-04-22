import { AxiosError } from 'axios';
import { AppError } from '../src/utils/error/AppError';
import { ErrorCodes } from '../src/utils/error/errorCodes';
import { parseAxiosError } from '../src/utils/error/parseAxiosError';

describe('parseAxiosError', () => {
  it('maps 401 to UNAUTHORIZED', () => {
    const err = new AxiosError('Unauthorized');
    err.response = {
      status: 401,
      data: { message: 'Invalid token' },
      statusText: 'Unauthorized',
      headers: {},
      config: {} as never,
    };
    const result = parseAxiosError(err);
    expect(result.message).toBe('Invalid token');
    expect(result.code).toBe(ErrorCodes.UNAUTHORIZED);
  });

  it('maps network failure', () => {
    const err = new AxiosError('Network Error');
    err.code = 'ERR_NETWORK';
    const result = parseAxiosError(err);
    expect(result.code).toBe(ErrorCodes.NETWORK);
  });

  it('passes through AppError', () => {
    const original = new AppError('x', ErrorCodes.VALIDATION);
    expect(parseAxiosError(original)).toBe(original);
  });
});
