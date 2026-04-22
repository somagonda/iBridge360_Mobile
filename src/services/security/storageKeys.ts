/**
 * Single source of truth for encrypted storage keys (tokens and sensitive blobs).
 */
export const StorageKeys = {
  IBRIDGE_TOKEN: 'iBridge360',
  ILEARN_TOKEN: 'iLearn',
  ILEARN_PROFILE: 'iLearnProfile',
  ICAPABILITY_TOKEN: 'iCapability',
  ICAPABILITY_USER_JSON: 'iCapabilityUser',
  IBRIDGE_USER_JSON: 'user',
  LOGIN_SOURCE: 'loginSource',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];
