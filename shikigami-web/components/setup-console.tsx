"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type JobStatus = "queued" | "running" | "retry_wait" | "succeeded" | "failed" | "cancelled";

interface SetupJob {
  id: string;
  status: JobStatus;
  currentStep: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  idempotencyKey: string;
  result: Record<string, unknown> | null;
}

interface SetupEvent {
  id: number;
  message: string;
  level: "info" | "warn" | "error";
  createdAt: string;
}

interface SetupCreateResponse {
  job: SetupJob;
}

const terminalStates = new Set<JobStatus>(["succeeded", "failed", "cancelled"]);

function toBoolean(value: string): boolean {
  return value === "true";
}

export function SetupConsole() {
  const [deploymentName, setDeploymentName] = useState("shikigami-agent");
  const [hetznerApiKey, setHetznerApiKey] = useState("");
  const [serverType, setServerType] = useState("cpx11");
  const [location, setLocation] = useState("ash");
  const [image, setImage] = useState("ubuntu-24.04");
  const [aiProvider, setAiProvider] = useState("openrouter");
  const [aiApiKey, setAiApiKey] = useState("");
  const [model, setModel] = useState("moonshotai/kimi-k2.5");
  const [telegramBotToken, setTelegramBotToken] = useState("");
  const [telegramAllowFrom, setTelegramAllowFrom] = useState("");
  const [tailscaleEnabled, setTailscaleEnabled] = useState("false");
  const [tailscaleAuthKey, setTailscaleAuthKey] = useState("");
  const [tailscaleHostname, setTailscaleHostname] = useState("");
  const [exposureKind, setExposureKind] = useState("ip_http");
  const [exposureHost, setExposureHost] = useState("");

  const [job, setJob] = useState<SetupJob | null>(null);
  const [events, setEvents] = useState<SetupEvent[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publicUrl = useMemo(() => {
    if (!job?.result) return null;
    const gateway = job.result.gateway as { publicUrl?: string } | undefined;
    return gateway?.publicUrl ?? null;
  }, [job]);

  useEffect(() => {
    if (!job?.id || terminalStates.has(job.status)) {
      return;
    }

    const run = async () => {
      const [jobResponse, eventsResponse] = await Promise.all([
        fetch(`/api/setups/${job.id}`, { cache: "no-store" }),
        fetch(`/api/setups/${job.id}/events`, { cache: "no-store" }),
      ]);

      if (jobResponse.ok) {
        const payload = (await jobResponse.json()) as { job: SetupJob };
        setJob(payload.job);
      }

      if (eventsResponse.ok) {
        const payload = (await eventsResponse.json()) as { events: SetupEvent[] };
        setEvents(payload.events);
      }
    };

    void run();
    const id = setInterval(() => void run(), 4000);
    return () => clearInterval(id);
  }, [job?.id, job?.status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/setups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          deploymentName,
          hetznerApiKey,
          serverType,
          location,
          image,
          aiProvider,
          aiApiKey,
          model,
          telegramBotToken,
          telegramAllowFrom,
          tailscaleEnabled: toBoolean(tailscaleEnabled),
          tailscaleAuthKey,
          tailscaleHostname,
          exposureKind,
          exposureHost: exposureHost.trim() || null,
        }),
      });

      const payload = (await response.json()) as SetupCreateResponse & { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(payload.message ?? payload.error ?? "Failed to create setup job");
      }

      setJob(payload.job);
      setEvents([]);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Failed to create setup";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function openGateway() {
    if (!job) return;
    setOpening(true);
    setError(null);

    try {
      const response = await fetch(`/api/setups/${job.id}/launch-url`, {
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
      const message = caught instanceof Error ? caught.message : "Failed to open gateway";
      setError(message);
    } finally {
      setOpening(false);
    }
  }

  return (
    <>
      <section className="card">
        <h2>Setup Shikigami</h2>
        <p className="muted">Provision a Hetzner server, configure trusted-proxy auth, and receive an open link.</p>
        <form onSubmit={handleSubmit}>
          <div className="grid">
            <div>
              <label htmlFor="deploymentName">Deployment Name</label>
              <input id="deploymentName" value={deploymentName} onChange={(e) => setDeploymentName(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="hetznerApiKey">Hetzner API Key</label>
              <input id="hetznerApiKey" value={hetznerApiKey} onChange={(e) => setHetznerApiKey(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="serverType">Server Type</label>
              <input id="serverType" value={serverType} onChange={(e) => setServerType(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="location">Location</label>
              <input id="location" value={location} onChange={(e) => setLocation(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="image">Image</label>
              <input id="image" value={image} onChange={(e) => setImage(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="aiProvider">AI Provider</label>
              <input id="aiProvider" value={aiProvider} onChange={(e) => setAiProvider(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="aiApiKey">AI API Key</label>
              <input id="aiApiKey" value={aiApiKey} onChange={(e) => setAiApiKey(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="model">Model</label>
              <input id="model" value={model} onChange={(e) => setModel(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="telegramBotToken">Telegram Bot Token</label>
              <input id="telegramBotToken" value={telegramBotToken} onChange={(e) => setTelegramBotToken(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="telegramAllowFrom">Telegram Allow From (user id)</label>
              <input id="telegramAllowFrom" value={telegramAllowFrom} onChange={(e) => setTelegramAllowFrom(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="tailscaleEnabled">Tailscale Enabled</label>
              <select id="tailscaleEnabled" value={tailscaleEnabled} onChange={(e) => setTailscaleEnabled(e.target.value)}>
                <option value="false">No</option>
                <option value="true">Yes</option>
              </select>
            </div>
            <div>
              <label htmlFor="tailscaleAuthKey">Tailscale Auth Key</label>
              <input id="tailscaleAuthKey" value={tailscaleAuthKey} onChange={(e) => setTailscaleAuthKey(e.target.value)} />
            </div>
            <div>
              <label htmlFor="tailscaleHostname">Tailscale Hostname</label>
              <input id="tailscaleHostname" value={tailscaleHostname} onChange={(e) => setTailscaleHostname(e.target.value)} />
            </div>
            <div>
              <label htmlFor="exposureKind">Exposure Mode</label>
              <select id="exposureKind" value={exposureKind} onChange={(e) => setExposureKind(e.target.value)}>
                <option value="ip_http">Local IP HTTP</option>
                <option value="cloudflare_subdomain">Cloudflare Subdomain</option>
              </select>
            </div>
            <div>
              <label htmlFor="exposureHost">Exposure Host (optional)</label>
              <input id="exposureHost" value={exposureHost} onChange={(e) => setExposureHost(e.target.value)} />
            </div>
          </div>

          <div className="actions">
            <button className="btn primary" type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Setup Shikigami"}
            </button>
          </div>
        </form>

        {error ? <p className="error">{error}</p> : null}
      </section>

      {job ? (
        <section className="card">
          <h2>Setup Status</h2>
          <p>
            Job: <code>{job.id}</code>
          </p>
          <p>
            <span className="status-chip">{job.status}</span>
            {job.currentStep ? <> at step <code>{job.currentStep}</code></> : null}
          </p>
          {job.errorMessage ? <p className="error">{job.errorMessage}</p> : null}

          {publicUrl ? (
            <>
              <p>
                Gateway endpoint: <code>{publicUrl}</code>
              </p>
              <p className="muted">
                This endpoint requires an authenticated session. Use <strong>Open Server</strong> to sign in first.
              </p>
              <div className="actions">
                <button className="btn primary" type="button" onClick={openGateway} disabled={opening}>
                  {opening ? "Opening..." : "Open Server"}
                </button>
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      {events.length > 0 ? (
        <section className="card">
          <h2>Events</h2>
          <div className="logs">
            {events.map((entry) => `[${entry.createdAt}] ${entry.level.toUpperCase()} ${entry.message}`).join("\n")}
          </div>
        </section>
      ) : null}
    </>
  );
}
