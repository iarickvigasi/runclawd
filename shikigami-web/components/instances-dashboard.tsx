"use client";

import { useCallback, useEffect, useState } from "react";

type JobStatus = "queued" | "running" | "retry_wait" | "succeeded" | "failed" | "cancelled";

interface SetupJob {
  id: string;
  status: JobStatus;
  currentStep: string | null;
  errorMessage: string | null;
  createdAt: string;
  result: Record<string, unknown> | null;
}

function getGatewayPublicUrl(result: Record<string, unknown> | null): string | null {
  if (!result) {
    return null;
  }

  const gateway = result.gateway as { publicUrl?: string } | undefined;
  return gateway?.publicUrl ?? null;
}

function toDisplayDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

export function InstancesDashboard() {
  const [jobs, setJobs] = useState<SetupJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingJobId, setOpeningJobId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    try {
      const response = await fetch("/api/setups?limit=50", { cache: "no-store" });
      const payload = (await response.json()) as {
        jobs?: SetupJob[];
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload.message ?? payload.error ?? "Failed to load instances");
      }

      setJobs(payload.jobs ?? []);
      setError(null);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Failed to load instances";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
    const id = setInterval(() => void loadJobs(), 8000);
    return () => clearInterval(id);
  }, [loadJobs]);

  async function openServer(jobId: string) {
    setOpeningJobId(jobId);
    setError(null);

    try {
      const response = await fetch(`/api/setups/${jobId}/launch-url`, {
        method: "POST",
      });

      const payload = (await response.json()) as { launchUrl?: string; message?: string; error?: string };
      if (!response.ok || !payload.launchUrl) {
        throw new Error(payload.message ?? payload.error ?? "Failed to create launch URL");
      }

      const popup = window.open(payload.launchUrl, "_blank", "noopener,noreferrer");
      if (!popup) {
        window.location.assign(payload.launchUrl);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Failed to open server";
      setError(message);
    } finally {
      setOpeningJobId(null);
    }
  }

  return (
    <section className="card">
      <div className="instances-header">
        <h2>My Instances</h2>
        <button className="btn secondary" type="button" onClick={() => void loadJobs()}>
          Refresh
        </button>
      </div>

      <p className="muted">Open an instance with authenticated launch flow. Direct raw IP access will return 401.</p>

      {loading ? <p className="muted">Loading instances...</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {!loading && jobs.length === 0 ? <p className="muted">No instances yet. Create one below.</p> : null}

      {jobs.length > 0 ? (
        <div className="instances-list">
          {jobs.map((job) => {
            const publicUrl = getGatewayPublicUrl(job.result);
            const canOpen = job.status === "succeeded" && Boolean(publicUrl);

            return (
              <article className="instance-row" key={job.id}>
                <div className="instance-main">
                  <p className="instance-id">
                    <code>{job.id}</code>
                  </p>
                  <p className="instance-meta">
                    <span className="status-chip">{job.status}</span>
                    <span>Created: {toDisplayDate(job.createdAt)}</span>
                    {job.currentStep ? <span>Step: {job.currentStep}</span> : null}
                  </p>
                  {publicUrl ? (
                    <p className="instance-url">
                      Endpoint: <code>{publicUrl}</code>
                    </p>
                  ) : null}
                  {job.errorMessage ? <p className="error">{job.errorMessage}</p> : null}
                </div>

                <div className="instance-actions">
                  <button
                    className="btn primary"
                    type="button"
                    disabled={!canOpen || openingJobId === job.id}
                    onClick={() => void openServer(job.id)}
                  >
                    {openingJobId === job.id ? "Opening..." : "Open Server"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
