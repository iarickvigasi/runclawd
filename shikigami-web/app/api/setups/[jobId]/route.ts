import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getProvisioningJob } from "@/lib/provisioning";

interface Params {
  params: Promise<{ jobId: string }>;
}

export async function GET(_request: Request, context: Params) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const { jobId } = await context.params;
    const job = await getProvisioningJob(jobId);
    if (job.userId !== userId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      { error: "setup_lookup_failed", message: error instanceof Error ? error.message : String(error) },
      { status: 400 }
    );
  }
}
