import { randomUUID } from "crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { getVerifierPublicKeyPem } from "@/lib/gateway-token";
import { generateExposureHost, sanitizeDeploymentName } from "@/lib/naming";
import { createProvisioningJob, listProvisioningJobs } from "@/lib/provisioning";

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

interface HetznerServerTypeLocation {
  name: string;
}

interface HetznerServerTypeRecord {
  name: string;
  locations?: HetznerServerTypeLocation[];
}

async function validateHetznerPlacement(
  apiKey: string,
  serverType: string,
  location: string
): Promise<void> {
  const response = await fetch("https://api.hetzner.cloud/v1/server_types?per_page=200", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to validate Hetzner server placement. Verify API key permissions and try again.");
  }

  const body = (await response.json()) as { server_types?: HetznerServerTypeRecord[] };
  const serverTypes = Array.isArray(body.server_types) ? body.server_types : [];
  const selectedType = serverTypes.find((entry) => entry.name === serverType);

  if (!selectedType) {
    throw new Error(`Unknown Hetzner server type "${serverType}".`);
  }

  const supportedLocations = (selectedType.locations ?? [])
    .map((entry) => entry.name)
    .filter(Boolean);

  if (!supportedLocations.includes(location)) {
    throw new Error(
      `Hetzner server type "${serverType}" is not available in "${location}". Supported locations: ${supportedLocations.join(", ")}.`
    );
  }
}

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
    const serverType = payload.serverType || "cpx11";
    const location = payload.location || "ash";
    const image = payload.image || "ubuntu-24.04";

    await validateHetznerPlacement(payload.hetznerApiKey, serverType, location);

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
        serverType,
        location,
        image,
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

export async function GET(request: Request) {
  try {
    const env = getEnv();
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limitRaw = Number(searchParams.get("limit") ?? "50");
    const limit = Number.isNaN(limitRaw) ? 50 : limitRaw;

    const jobs = await listProvisioningJobs({
      tenantId: env.tenantId,
      userId,
      limit,
    });

    return NextResponse.json({ jobs });
  } catch (error) {
    return NextResponse.json(
      { error: "setup_list_failed", message: error instanceof Error ? error.message : String(error) },
      { status: 400 }
    );
  }
}
