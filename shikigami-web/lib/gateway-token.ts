import { createPrivateKey, createPublicKey } from "crypto";
import { SignJWT, importPKCS8 } from "jose";
import { getEnv } from "@/lib/env";

let signingKeyPromise: Promise<CryptoKey> | null = null;

function getSigningKey(): Promise<CryptoKey> {
  if (!signingKeyPromise) {
    const env = getEnv();
    signingKeyPromise = importPKCS8(env.tokenPrivateKey, "EdDSA");
  }
  return signingKeyPromise;
}

export function getVerifierPublicKeyPem(): string {
  const env = getEnv();
  const privateKey = createPrivateKey(env.tokenPrivateKey);
  const publicKey = createPublicKey(privateKey);
  return publicKey.export({ format: "pem", type: "spki" }).toString();
}

export async function signGatewayAccessToken(input: {
  userId: string;
  email: string;
  audience: string;
}): Promise<string> {
  const env = getEnv();
  const key = await getSigningKey();
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({
    email: input.email,
  })
    .setProtectedHeader({ alg: "EdDSA" })
    .setIssuer(env.tokenIssuer)
    .setAudience(input.audience)
    .setSubject(input.userId)
    .setIssuedAt(now)
    .setExpirationTime(now + env.tokenTtlSeconds)
    .sign(key);
}
