import { generateKeyPairSync, createCipheriv, createDecipheriv, randomBytes } from 'crypto';

export interface SshKeyPair {
  publicKey: string;
  privateKey: string;
}

// Helper: encode a uint32 big-endian
function uint32BE(n: number): Buffer {
  const buf = Buffer.alloc(4);
  buf.writeUInt32BE(n);
  return buf;
}

// Helper: encode an SSH string (uint32 length + data)
function sshString(data: Buffer | string): Buffer {
  const buf = typeof data === 'string' ? Buffer.from(data) : data;
  return Buffer.concat([uint32BE(buf.length), buf]);
}

/**
 * Generate an ed25519 SSH key pair for an instance.
 * Returns the public key in OpenSSH format (for authorized_keys)
 * and the private key in OpenSSH format (for ssh2 client).
 *
 * ssh2 requires OpenSSH format (-----BEGIN OPENSSH PRIVATE KEY-----),
 * NOT PKCS8 PEM (-----BEGIN PRIVATE KEY-----).
 */
export function generateSshKeyPair(): SshKeyPair {
  const { publicKey: pubDer, privateKey: privDer } = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });

  // Extract raw 32-byte ed25519 public key from SPKI DER (last 32 bytes)
  const rawPubKey = pubDer.subarray(pubDer.length - 32);

  // Extract raw 32-byte ed25519 private seed from PKCS8 DER
  // PKCS8 DER structure: 30 2e 02 01 00 30 05 06 03 2b 65 70 04 22 04 20 <32-byte seed>
  // The seed starts at byte 16
  const rawPrivSeed = privDer.subarray(16, 48);

  // -- Build OpenSSH public key string --
  const pubBlob = Buffer.concat([sshString('ssh-ed25519'), sshString(rawPubKey)]);
  const openSshPublicKey = `ssh-ed25519 ${pubBlob.toString('base64')} openclaw-instance`;

  // -- Build OpenSSH private key (unencrypted) --
  // ed25519 private key in OpenSSH wire format is seed (32) + public (32) = 64 bytes
  const privKeyData = Buffer.concat([rawPrivSeed, rawPubKey]);

  const checkInt = randomBytes(4);
  const comment = '';

  const privPayload = Buffer.concat([
    checkInt,
    checkInt, // checkint repeated to verify decryption
    sshString('ssh-ed25519'),
    sshString(rawPubKey),
    sshString(privKeyData),
    sshString(comment),
  ]);

  // Pad to 8-byte block boundary with 1,2,3,4...
  const padNeeded = (8 - (privPayload.length % 8)) % 8;
  const padding = Buffer.alloc(padNeeded);
  for (let i = 0; i < padNeeded; i++) padding[i] = i + 1;
  const paddedPriv = Buffer.concat([privPayload, padding]);

  const keyBody = Buffer.concat([
    Buffer.from('openssh-key-v1\0'), // magic
    sshString('none'), // cipher
    sshString('none'), // kdf
    sshString(Buffer.alloc(0)), // kdf options
    uint32BE(1), // number of keys
    sshString(pubBlob), // public key blob
    sshString(paddedPriv), // private section
  ]);

  const b64 = keyBody.toString('base64');
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 70) {
    lines.push(b64.substring(i, i + 70));
  }
  const openSshPrivateKey = `-----BEGIN OPENSSH PRIVATE KEY-----\n${lines.join('\n')}\n-----END OPENSSH PRIVATE KEY-----\n`;

  return { publicKey: openSshPublicKey, privateKey: openSshPrivateKey };
}

/**
 * Encrypt a private key using AES-256-GCM for storage in the database.
 */
export function encryptPrivateKey(key: string, secret: string): string {
  const secretBuffer = Buffer.from(secret, 'hex');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secretBuffer, iv);

  let encrypted = cipher.update(key, 'utf8', 'base64');
  encrypted += cipher.final('base64');

  const authTag = cipher.getAuthTag();

  // Format: iv:authTag:encrypted (all base64)
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
}

/**
 * Decrypt a private key from the database using AES-256-GCM.
 */
export function decryptPrivateKey(encrypted: string, secret: string): string {
  const secretBuffer = Buffer.from(secret, 'hex');
  const [ivB64, authTagB64, dataB64] = encrypted.split(':');

  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(authTagB64, 'base64');

  const decipher = createDecipheriv('aes-256-gcm', secretBuffer, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(dataB64, 'base64', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
