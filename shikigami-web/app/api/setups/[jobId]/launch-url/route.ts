import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { signGatewayAccessToken } from "@/lib/gateway-token";
import { getProvisioningJob } from "@/lib/provisioning";

interface Params {
  params: Promise<{ jobId: string }>;
}

function getGatewayPublicUrl(jobResult: Record<string, unknown> | null): string | null {
  if (!jobResult) return null;
  const gateway = jobResult.gateway as { mode?: string; publicUrl?: string } | undefined;
  if (!gateway || gateway.mode !== "trusted_proxy" || !gateway.publicUrl) {
    return null;
  }
  return gateway.publicUrl;
}

export async function POST(_request: Request, context: Params) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const user = await currentUser();
    const email = user?.primaryEmailAddress?.emailAddress;
    if (!email) {
      return NextResponse.json(
        { error: "missing_email", message: "The authenticated user has no primary email address." },
        { status: 400 }
      );
    }

    const { jobId } = await context.params;
    const job = await getProvisioningJob(jobId);
    if (job.userId !== userId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    if (job.status !== "succeeded") {
      return NextResponse.json(
        { error: "job_not_ready", message: "Provisioning job has not completed successfully yet." },
        { status: 409 }
      );
    }

    const publicUrl = getGatewayPublicUrl(job.result);
    if (!publicUrl) {
      return NextResponse.json(
        { error: "public_url_missing", message: "No trusted-proxy public URL was produced for this job." },
        { status: 409 }
      );
    }

    const audience = `shikigami-gateway:${job.idempotencyKey}`;
    const signedToken = await signGatewayAccessToken({
      userId,
      email,
      audience,
    });

    const trimmedPublicUrl = publicUrl.replace(/\/+$/, "");
    const launchUrl = `${trimmedPublicUrl}/_auth/exchange?token=${encodeURIComponent(signedToken)}`;
    return NextResponse.json({
      launchUrl,
      publicUrl: trimmedPublicUrl,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "launch_url_failed", message: error instanceof Error ? error.message : String(error) },
      { status: 400 }
    );
  }
}
