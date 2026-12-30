/** AES-256-GCM for fingerprint templates held between the source and target terminal. */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const OPTIONS = { authTagLength: 16 };

/** Read when used, so the server still starts without it. Throws if unset or not 32 base64 bytes. */
export function templateKey(): Buffer {
  const raw = process.env.DEVICE_TEMPLATE_KEY?.trim();
  if (!raw) throw new Error('DEVICE_TEMPLATE_KEY is not set');
  if (!/^[A-Za-z0-9+/]{43}=$/.test(raw)) throw new Error('DEVICE_TEMPLATE_KEY must be 32 bytes encoded as base64');
  return Buffer.from(raw, 'base64');
}

/** `context` (the migration item id) is authenticated, so a payload cannot be moved to another row. */
export function encryptPayload(plaintext: string, context: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, templateKey(), iv, OPTIONS);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return ['v1', iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.');
}

export function decryptPayload(payload: string, context: string): string {
  const [version, iv, tag, data, extra] = payload.split('.');
  if (version !== 'v1' || !iv || !tag || data === undefined || extra !== undefined) {
    throw new Error('Unreadable encrypted payload');
  }
  const decipher = createDecipheriv(ALGORITHM, templateKey(), Buffer.from(iv, 'base64'), OPTIONS);
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
