import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { env } from '../../config/env';
import { parseAxiosError } from '../../utils/error/parseAxiosError';
import { reportError } from '../../utils/error/reportError';
import { getGlobalDispatch } from '../../app/storeRef';
import { secureStorage } from '../security/secureStorage';

export type HttpClientOptions = {
  baseURL: string;
  /** Optional bearer token provider (e.g. from secureStorage). */
  getAccessToken?: () => Promise<string | null>;
  /**
   * When true, a 401 response will clear all stored tokens and dispatch logoutLocal.
   * Only enable on the primary auth client (authHttp), NOT on iLearn/Capability clients
   * to avoid clearing the iBridge token when secondary exchanges fail.
   */
  autoLogoutOn401?: boolean;
  /**
   * Optional: called on 401 to obtain a fresh token.
   * If it returns a non-null token the original request is retried once with the new token.
   * Useful for iLearn / Capability whose tokens are derived from the iBridge token.
   */
  refreshTokenOn401?: () => Promise<string | null>;
};

function attachBearer(
  config: InternalAxiosRequestConfig,
  token: string | null,
): InternalAxiosRequestConfig {
  if (!token) return config;
  // Mirror web logic: strip any existing "Bearer " prefix before attaching.
  // The iLearn exchange endpoint returns tokens with "Bearer " already included,
  // so without this strip we'd send "Bearer Bearer <token>" → 401 Unauthorized.
  const cleanToken = token.replace(/^Bearer\s+/i, '').trim();
  if (!cleanToken) return config;
  const bearerValue = `Bearer ${cleanToken}`;
  const headers = config.headers ?? {};
  if (typeof (headers as { set?: (k: string, v: string) => void }).set === 'function') {
    (headers as { set: (k: string, v: string) => void }).set('Authorization', bearerValue);
    return { ...config, headers };
  }
  (config.headers as Record<string, string>) = {
    ...(headers as Record<string, string>),
    Authorization: bearerValue,
  };
  return config;
}

/**
 * Shared axios instance with timeout, auth injection, and normalized errors.
 */
export function createHttpClient(options: HttpClientOptions): AxiosInstance {
  const client = axios.create({
    baseURL: options.baseURL,
    timeout: env.httpTimeoutMs,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use(
    async (config) => {
      if (!options.getAccessToken) return config;
      const token = await options.getAccessToken();
      return attachBearer(config, token);
    },
    (error) => Promise.reject(parseAxiosError(error)),
  );

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const parsed = parseAxiosError(error);
      reportError(parsed, { baseURL: options.baseURL, url: error?.config?.url });

      const originalConfig = error?.config as (typeof error.config & { _retried?: boolean }) | undefined;

      // ── Token-refresh retry (e.g. iLearn 401) ──────────────────────────────
      if (
        parsed.code === 'UNAUTHORIZED' &&
        options.refreshTokenOn401 &&
        originalConfig &&
        !originalConfig._retried
      ) {
        originalConfig._retried = true;
        const newToken = await options.refreshTokenOn401().catch(() => null);
        if (newToken) {
          // Retry: request interceptors run again and attach Bearer from storage
          // (refresh handler must persist the new token). Avoid setting Authorization here —
          // a token value that already included "Bearer " would become "Bearer Bearer …".
          return client(originalConfig);
        }
      }

      // ── Auto-logout on 401 (primary auth client only) ──────────────────────
      // Only when there is an existing session — prevents wiping tokens during login.
      if (parsed.code === 'UNAUTHORIZED' && options.autoLogoutOn401) {
        const currentToken = options.getAccessToken ? await options.getAccessToken().catch(() => null) : null;
        if (currentToken) {
          await secureStorage.clear().catch(() => {});
          const dispatch = getGlobalDispatch();
          if (dispatch) {
            const { logoutLocal } = await import('../../features/auth/authSlice');
            dispatch(logoutLocal());
          }
        }
      }

      return Promise.reject(parsed);
    },
  );

  return client;
}
