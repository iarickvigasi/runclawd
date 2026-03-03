import { z } from "zod";

const RawEnvSchema = z.object({
  PROVISIONING_API_URL: z.string().url().default("http://127.0.0.1:8080"),
  PROVISIONING_API_KEY: z.string().min(1),
  SHIKIGAMI_TENANT_ID: z.string().min(1).default("default"),
  SHIKIGAMI_TOKEN_PRIVATE_KEY: z.string().min(1),
  SHIKIGAMI_TOKEN_ISSUER: z.string().min(1).default("shikigami-web"),
  SHIKIGAMI_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(86400),
  SHIKIGAMI_GATEWAY_USER_HEADER: z.string().min(1).default("x-shikigami-user-id"),
  SHIKIGAMI_GATEWAY_EMAIL_HEADER: z.string().min(1).default("x-shikigami-user-email"),
  SHIKIGAMI_TRUSTED_PROXY_CIDRS: z
    .string()
    .min(1)
    .default("127.0.0.1/32,::1/128"),
  CLOUDFLARE_ROOT_DOMAIN: z.string().optional(),
});

export interface AppEnv {
  provisioningApiUrl: string;
  provisioningApiKey: string;
  tenantId: string;
  tokenPrivateKey: string;
  tokenIssuer: string;
  tokenTtlSeconds: number;
  gatewayUserHeader: string;
  gatewayEmailHeader: string;
  trustedProxyCidrs: string[];
  cloudflareRootDomain: string | null;
}

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = RawEnvSchema.parse({
    ...process.env,
    SHIKIGAMI_TOKEN_PRIVATE_KEY: process.env.SHIKIGAMI_TOKEN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  });

  cachedEnv = {
    provisioningApiUrl: parsed.PROVISIONING_API_URL.replace(/\/+$/, ""),
    provisioningApiKey: parsed.PROVISIONING_API_KEY,
    tenantId: parsed.SHIKIGAMI_TENANT_ID,
    tokenPrivateKey: parsed.SHIKIGAMI_TOKEN_PRIVATE_KEY,
    tokenIssuer: parsed.SHIKIGAMI_TOKEN_ISSUER,
    tokenTtlSeconds: parsed.SHIKIGAMI_TOKEN_TTL_SECONDS,
    gatewayUserHeader: parsed.SHIKIGAMI_GATEWAY_USER_HEADER,
    gatewayEmailHeader: parsed.SHIKIGAMI_GATEWAY_EMAIL_HEADER,
    trustedProxyCidrs: parsed.SHIKIGAMI_TRUSTED_PROXY_CIDRS.split(",")
      .map((entry) => entry.trim())
      .filter(Boolean),
    cloudflareRootDomain: parsed.CLOUDFLARE_ROOT_DOMAIN?.trim() || null,
  };

  return cachedEnv;
}
