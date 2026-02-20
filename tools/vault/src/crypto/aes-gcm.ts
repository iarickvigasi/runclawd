import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';
import type { Result } from '@shikigami/types';
import { err, ok } from '@shikigami/types';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns base64(iv + ciphertext + authTag).
 * Never throws -- returns Result<string>.
 */
export function encrypt(plaintext: string, key: Buffer): Result<string> {
  try {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    const combined = Buffer.concat([iv, encrypted, tag]);
    return ok(combined.toString('base64'));
  } catch (e) {
    return err('ENCRYPTION_FAILED', (e as Error).message);
  }
}

/**
 * Decrypt a base64-encoded AES-256-GCM ciphertext.
 * Expects format: base64(iv + ciphertext + authTag).
 * Never throws -- returns Result<string>.
 */
export function decrypt(ciphertext: string, key: Buffer): Result<string> {
  try {
    const combined = Buffer.from(ciphertext, 'base64');
    if (combined.length < IV_LENGTH + TAG_LENGTH) {
      return err('DECRYPTION_FAILED', 'Ciphertext too short');
    }
    const iv = combined.subarray(0, IV_LENGTH);
    const tag = combined.subarray(combined.length - TAG_LENGTH);
    const encrypted = combined.subarray(
      IV_LENGTH,
      combined.length - TAG_LENGTH,
    );
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return ok(decrypted.toString('utf8'));
  } catch (e) {
    return err('DECRYPTION_FAILED', (e as Error).message);
  }
}
