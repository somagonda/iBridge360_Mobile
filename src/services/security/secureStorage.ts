import EncryptedStorage from 'react-native-encrypted-storage';
import type { StorageKey } from './storageKeys';
import { StorageKeys } from './storageKeys';

/**
 * OS-backed encrypted storage for credentials. Prefer this over AsyncStorage for tokens.
 */
export const secureStorage = {
  async set(key: StorageKey, value: string): Promise<void> {
    await EncryptedStorage.setItem(key, value);
  },

  async get(key: StorageKey): Promise<string | null> {
    return EncryptedStorage.getItem(key);
  },

  async remove(key: StorageKey): Promise<void> {
    await EncryptedStorage.removeItem(key);
  },

  /**
   * Removes every known key individually.
   * EncryptedStorage.clear() is unreliable on Android and may leave tokens behind,
   * causing auto-login after logout.
   */
  async clear(): Promise<void> {
    await Promise.allSettled(
      Object.values(StorageKeys).map(key => EncryptedStorage.removeItem(key)),
    );
  },
};
