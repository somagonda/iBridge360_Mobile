import { env } from '../../config/env';
import { refreshIcapabilityToken } from '../../services/http/clients';
import { StorageKeys } from '../../services/security/storageKeys';
import { secureStorage } from '../../services/security/secureStorage';

function capabilityUrl(path: string): string {
  const base = env.capabilityBaseUrl.replace(/\/?$/, '/');
  return `${base}${path.replace(/^\//, '')}`;
}

/**
 * POST multipart to Capability using fetch (RN FormData + axios default Content-Type breaks boundaries).
 */
export async function capabilityMultipartPost(
  path: string,
  formData: FormData,
): Promise<{ ok: boolean; status: number; json: () => Promise<Record<string, unknown>> }> {
  const getToken = async () => {
    const raw = await secureStorage.get(StorageKeys.ICAPABILITY_TOKEN);
    return raw ? raw.replace(/^Bearer\s+/i, '').trim() : null;
  };

  let token = await getToken();
  const doFetch = async (t: string | null) =>
    fetch(capabilityUrl(path), {
      method: 'POST',
      headers: t ? { Authorization: `Bearer ${t}` } : {},
      body: formData,
    });

  let res = await doFetch(token);
  if (res.status === 401) {
    const fresh = await refreshIcapabilityToken();
    if (fresh) res = await doFetch(fresh);
  }

  return {
    ok: res.ok,
    status: res.status,
    json: () => res.json().catch(() => ({})),
  };
}
