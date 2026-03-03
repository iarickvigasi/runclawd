import { randomUUID } from "crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { getVerifierPublicKeyPem } from "@/lib/gateway-token";
import { generateExposureHost, sanitizeDeploymentName } from "@/lib/naming";
import { createProvisioningJob } from "@/lib/provisioning";

const SetupRequestSchema = z.object({
  deploymentName: z.string().min(1),
  hetznerApiKey: z.string().min(1),
  serverType: z.string().optional(),
  location: z.string().optional(),
  image: z.string().optional(),
  aiProvider: z.string().min(1),
  aiApiKey: z.string().min(1),
  model: z.string().min(1),
  telegramBotToken: z.string().min(1),
  telegramAllowFrom: z.string().min(1),
  tailscaleEnabled: z.boolean().default(false),
  tailscaleAuthKey: z.string().optional(),
  tailscaleHostname: z.string().optional(),
  exposureKind: z.enum(["ip_http", "cloudflare_subdomain"]).default("ip_http"),
  exposureHost: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const env = getEnv();
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const payload = SetupRequestSchema.parse(body);

    const user = await currentUser();
    const email = user?.primaryEmailAddress?.emailAddress;
    if (!email) {
      return NextResponse.json(
        {
          error: "missing_email",
          message: "The authenticated user has no primary email address.",
        },
        { status: 400 }
      );
    }

    const deploymentName = sanitizeDeploymentName(payload.deploymentName);
    const idempotencyKey = randomUUID();
    const audience = `shikigami-gateway:${idempotencyKey}`;

    let exposureHost: string | null = payload.exposureHost?.trim() || null;
    if (payload.exposureKind === "cloudflare_subdomain" && !exposureHost) {
      if (!env.cloudflareRootDomain) {
        return NextResponse.json(
          {
            error: "cloudflare_root_domain_missing",
            message: "CLOUDFLARE_ROOT_DOMAIN must be configured to auto-generate a subdomain host.",
          },
          { status: 400 }
        );
      }
      exposureHost = generateExposureHost(deploymentName, env.cloudflareRootDomain);
    }

    const response = await createProvisioningJob({
      tenantId: env.tenantId,
      userId,
      idempotencyKey,
      deploymentName,
      provider: "hetzner",
      providerApiKey: payload.hetznerApiKey,
      hetzner: {
        serverType: payload.serverType || "cpx11",
        location: payload.location || "ash",
        image: payload.image || "ubuntu-24.04",
      },
      openclaw: {
        aiProvider: payload.aiProvider,
        aiApiKey: payload.aiApiKey,
        model: payload.model,
        channel: "telegram",
        telegramBotToken: payload.telegramBotToken,
        telegramAllowFrom: payload.telegramAllowFrom,
        gatewayPort: 18789,
      },
      tailscale: {
        enabled: payload.tailscaleEnabled,
        authKey: payload.tailscaleAuthKey || undefined,
        hostname: payload.tailscaleHostname || undefined,
      },
      gatewayAccess: {
        mode: "trusted_proxy",
        owner: {
          userId,
          email,
        },
        headers: {
          userId: env.gatewayUserHeader,
          email: env.gatewayEmailHeader,
        },
        trustedProxyCidrs: env.trustedProxyCidrs,
        tokenVerifier: {
          issuer: env.tokenIssuer,
          audience,
          publicKeyPem: getVerifierPublicKeyPem(),
        },
        exposure: {
          kind: payload.exposureKind,
          host: exposureHost,
        },
      },
      metadata: {
        requestedBy: userId,
        requestedByEmail: email,
      },
    });

    return NextResponse.json({
      job: response.job,
      exposureHost,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "setup_create_failed", message: error instanceof Error ? error.message : String(error) },
      { status: 400 }
    );
  }
}
