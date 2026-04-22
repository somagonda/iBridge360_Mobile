const SENSITIVE_KEYS = new Set([
  'authorization',
  'password',
  'token',
  'access_token',
  'refresh_token',
  'secret',
]);

function redactKey(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase());
}

/**
 * Recursively redacts sensitive keys before logging or crash reports.
 */
export function sanitizeForLog(value: unknown): unknown {
  if (value == null) return value;
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (Array.isArray(value)) {
    return value.map((v) => sanitizeForLog(v));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactKey(k) ? '[REDACTED]' : sanitizeForLog(v);
    }
    return out;
  }
  return value;
}
