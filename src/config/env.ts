/**
 * Mobile runtime config.
 * Uses safe fallbacks from existing web env where appropriate.
 * Never hardcode private server secrets (e.g. GROQ or Vimeo access tokens) in client apps.
 */
const runtimeEnv =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env ?? {};

export const env = {
  authBaseUrl: runtimeEnv.AUTH_BASE_URL ?? 'https://learner.ibridge360.com',
  ilearnBaseUrl: runtimeEnv.ILEARN_BASE_URL ?? 'https://ilearn.ibridge360.com/api',
  capabilityBaseUrl:
    runtimeEnv.CAPABILITY_BASE_URL ?? 'https://icapability.ibridge360.com/api/',
    // runtimeEnv.CAPABILITY_BASE_URL ?? 'http://192.168.0.105:5000/api/',
  razorpayKey: runtimeEnv.RAZORPAY_KEY ?? 'rzp_live_V0bdR8Mf4UcEs1',
  /** Request timeout in ms */
  httpTimeoutMs: 30_000,
} as const;
