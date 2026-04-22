import axios from 'axios';
import { env } from '../../config/env';
import { StorageKeys } from '../security/storageKeys';
import { secureStorage } from '../security/secureStorage';
import { createHttpClient } from './createHttpClient';

async function getIbridgeToken(): Promise<string | null> {
  return secureStorage.get(StorageKeys.IBRIDGE_TOKEN);
}

async function getIlearnToken(): Promise<string | null> {
  return secureStorage.get(StorageKeys.ILEARN_TOKEN);
}

async function getIcapabilityToken(): Promise<string | null> {
  return secureStorage.get(StorageKeys.ICAPABILITY_TOKEN);
}

function capabilityIbridgeExchangeUrl(ibridgeToken: string): string {
  const base = env.capabilityBaseUrl.replace(/\/?$/, '/');
  return `${base}ibridge?skill=${encodeURIComponent(ibridgeToken)}`;
}

/**
 * Parse capability `/ibridge?skill=` JSON (same shapes as login + iLearn refresh).
 */
function parseCapabilityExchangeToken(data: unknown): string | null {
  if (data == null) return null;
  let raw: string | null = null;
  if (typeof data === 'string' && data.length > 10) {
    raw = data;
  } else if (data && typeof data === 'object') {
    const o = data as { token?: unknown; data?: { token?: unknown } };
    const t = o.token ?? o.data?.token;
    if (typeof t === 'string' && t.length > 10) raw = t;
  }
  if (!raw) return null;
  return raw.replace(/^Bearer\s+/i, '').trim();
}

/**
 * Re-exchange the stored iBridge token for a fresh iCapability token.
 * Called automatically when any capability request gets a 401.
 * Mirrors login: GET …/ibridge?skill=<iBridgeToken> (plain axios — no capability Bearer).
 */
export async function refreshIcapabilityToken(): Promise<string | null> {
  try {
    const ibridgeToken = await getIbridgeToken();
    if (!ibridgeToken) {
      console.warn('[capabilityHttp] 401 refresh: no iBridge token stored');
      return null;
    }
    console.warn('[capabilityHttp] 401 refresh: re-exchanging iBridge token for capability token…');
    const cleanIbridgeToken = ibridgeToken.replace(/^Bearer\s+/i, '').trim();
    if (!cleanIbridgeToken) return null;

    const res = await axios.get(capabilityIbridgeExchangeUrl(cleanIbridgeToken), {
      timeout: 15000,
      headers: { Accept: 'application/json' },
    });

    const newToken = parseCapabilityExchangeToken(res?.data);
    if (newToken && newToken.length > 10) {
      await secureStorage.set(StorageKeys.ICAPABILITY_TOKEN, newToken);
      console.warn('[capabilityHttp] 401 refresh: new capability token stored');
      return newToken;
    }
    console.warn(
      '[capabilityHttp] 401 refresh: exchange response had no token',
      JSON.stringify(res?.data)?.slice(0, 120),
    );
    return null;
  } catch (err) {
    console.warn('[capabilityHttp] 401 refresh failed:', String(err));
    return null;
  }
}

/**
 * Re-exchange the stored iBridge token for a fresh iLearn token.
 * Called automatically when any iLearn request gets a 401.
 * Mirrors the web login step: GET /ibridge/user/<iBridgeToken>
 */
async function refreshIlearnToken(): Promise<string | null> {
  try {
    const ibridgeToken = await getIbridgeToken();
    if (!ibridgeToken) {
      console.warn('[ilearnHttp] 401 refresh: no iBridge token stored');
      return null;
    }
    console.warn('[ilearnHttp] 401 refresh: re-exchanging iBridge token for iLearn token…');
    const res = await axios.get(
      `${env.ilearnBaseUrl}/ibridge/user/${ibridgeToken}`,
      { timeout: 15000 },
    );
    const d = res?.data;
    let rawToken: string | null = null;
    if (typeof d === 'string' && d.length > 10) {
      rawToken = d;
    } else if (d && typeof d === 'object') {
      rawToken = (d.token ?? d.data?.token ?? null) as string | null;
    }
    // Strip any "Bearer " prefix — the iLearn exchange endpoint includes it in the token value
    const newToken = rawToken ? rawToken.replace(/^Bearer\s+/i, '').trim() : null;
    if (newToken && newToken.length > 10) {
      await secureStorage.set(StorageKeys.ILEARN_TOKEN, newToken);
      console.warn('[ilearnHttp] 401 refresh: new iLearn token stored');
      return newToken;
    }
    console.warn('[ilearnHttp] 401 refresh: exchange response had no token', JSON.stringify(res?.data)?.slice(0, 100));
    return null;
  } catch (err) {
    console.warn('[ilearnHttp] 401 refresh failed:', String(err));
    return null;
  }
}

/** IBRIDGE auth / programs API (wire AUTH_BASE_URL). */
export const authHttp = createHttpClient({
  baseURL: env.authBaseUrl,
  getAccessToken: getIbridgeToken,
  autoLogoutOn401: true, // Only the primary client triggers session expiry logout
});

/** iLearn API (wire ILEARN_BASE_URL). Automatically re-exchanges on 401. */
export const ilearnHttp = createHttpClient({
  baseURL: env.ilearnBaseUrl,
  getAccessToken: getIlearnToken,
  refreshTokenOn401: refreshIlearnToken,
});

/** Capability Node API (wire CAPABILITY_BASE_URL + `/api/` suffix in env when needed). */
export const capabilityHttp = createHttpClient({
  baseURL: env.capabilityBaseUrl,
  getAccessToken: getIcapabilityToken,
  refreshTokenOn401: refreshIcapabilityToken,
});
