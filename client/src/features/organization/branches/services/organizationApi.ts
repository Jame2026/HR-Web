import { api } from '@/shared/lib/apiClient';

// Keep the key after a failed response so a manual retry cannot duplicate a write.
const pending = new Map<string, string>();
export async function organizationMutation<T>(method: 'post' | 'patch' | 'put' | 'delete', path: string, body?: unknown): Promise<T> {
  const signature = JSON.stringify([method, path, body]);
  let key = pending.get(signature);
  if (!key) {
    if (pending.size >= 100) throw new Error('Too many unresolved saves. Reload before continuing.');
    key = crypto.randomUUID();
    pending.set(signature, key);
  }
  const options = { headers: { 'Idempotency-Key': key }, signal: AbortSignal.timeout(20000) };
  const result = method === 'delete' ? await api.delete<T>(path, options) : await api[method]<T>(path, body, options);
  pending.delete(signature);
  return result;
}
