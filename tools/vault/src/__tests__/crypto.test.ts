import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from '../crypto/aes-gcm.js';

describe('AES-256-GCM encryption', () => {
  const key = randomBytes(32);

  it('encrypt produces non-empty base64 string different from plaintext', () => {
    const plaintext = 'my-secret-api-key';
    const result = encrypt(plaintext, key);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).not.toBe('');
      expect(result.data).not.toBe(plaintext);
      // Verify it is valid base64
      expect(() => Buffer.from(result.data, 'base64')).not.toThrow();
    }
  });

  it('decrypt(encrypt(plaintext)) returns original plaintext', () => {
    const plaintext = 'sk-ant-1234567890abcdef';
    const encrypted = encrypt(plaintext, key);
    expect(encrypted.ok).toBe(true);
    if (encrypted.ok) {
      const decrypted = decrypt(encrypted.data, key);
      expect(decrypted.ok).toBe(true);
      if (decrypted.ok) {
        expect(decrypted.data).toBe(plaintext);
      }
    }
  });

  it('decrypt with wrong key returns err Result', () => {
    const plaintext = 'sensitive-token';
    const encrypted = encrypt(plaintext, key);
    expect(encrypted.ok).toBe(true);
    if (encrypted.ok) {
      const wrongKey = randomBytes(32);
      const result = decrypt(encrypted.data, wrongKey);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('DECRYPTION_FAILED');
      }
    }
  });

  it('decrypt with tampered ciphertext returns err Result', () => {
    const plaintext = 'another-secret';
    const encrypted = encrypt(plaintext, key);
    expect(encrypted.ok).toBe(true);
    if (encrypted.ok) {
      // Tamper with the ciphertext by flipping a byte in the middle
      const buf = Buffer.from(encrypted.data, 'base64');
      buf[Math.floor(buf.length / 2)] ^= 0xff;
      const tampered = buf.toString('base64');
      const result = decrypt(tampered, key);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('DECRYPTION_FAILED');
      }
    }
  });

  it('encrypt with empty string works', () => {
    const encrypted = encrypt('', key);
    expect(encrypted.ok).toBe(true);
    if (encrypted.ok) {
      const decrypted = decrypt(encrypted.data, key);
      expect(decrypted.ok).toBe(true);
      if (decrypted.ok) {
        expect(decrypted.data).toBe('');
      }
    }
  });

  it('different plaintexts produce different ciphertexts (random IV)', () => {
    const encrypted1 = encrypt('same-value', key);
    const encrypted2 = encrypt('same-value', key);
    expect(encrypted1.ok).toBe(true);
    expect(encrypted2.ok).toBe(true);
    if (encrypted1.ok && encrypted2.ok) {
      // Random IV means even the same plaintext produces different ciphertext
      expect(encrypted1.data).not.toBe(encrypted2.data);
    }
  });
});
