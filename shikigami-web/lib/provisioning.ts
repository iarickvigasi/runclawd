import { getEnv } from "@/lib/env";

export interface ProvisioningJob {
  id: string;
  tenantId: string;
  userId: string;
  idempotencyKey: string;
  status: "queued" | "running" | "retry_wait" | "succeeded" | "failed" | "cancelled";
  attempts: number;
  maxAttempts: number;
  currentStep: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  result: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface ProvisioningEvent {
  id: number;
  jobId: string;
  level: "info" | "warn" | "error";
  message: string;
  data: Record<string, unknown> | null;
  createdAt: string;
}

interface CreateJobResponse {
  created: boolean;
  job: ProvisioningJob;
}

async function provisioningFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const env = getEnv();
  const response = await fetch(`${env.provisioningApiUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-provisioning-api-key": env.provisioningApiKey,
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const body = (await response.json()) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(body.message ?? body.error ?? `Provisioning request failed (${response.status})`);
  }

  return body;
}

export async function createProvisioningJob(payload: Record<string, unknown>): Promise<CreateJobResponse> {
  return provisioningFetch<CreateJobResponse>("/v1/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listProvisioningJobs(params: {
  tenantId: string;
  userId: string;
  limit?: number;
}): Promise<ProvisioningJob[]> {
  const search = new URLSearchParams({
    tenantId: params.tenantId,
    userId: params.userId,
    limit: String(params.limit ?? 50),
  });
  const result = await provisioningFetch<{ jobs: ProvisioningJob[] }>(`/v1/jobs?${search.toString()}`);
  return result.jobs;
}

export async function getProvisioningJob(jobId: string): Promise<ProvisioningJob> {
  const result = await provisioningFetch<{ job: ProvisioningJob }>(`/v1/jobs/${encodeURIComponent(jobId)}`);
  return result.job;
}

export async function getProvisioningEvents(jobId: string, limit: number = 200): Promise<ProvisioningEvent[]> {
  const result = await provisioningFetch<{ events: ProvisioningEvent[] }>(
    `/v1/jobs/${encodeURIComponent(jobId)}/events?limit=${limit}`
  );
  return result.events;
}
