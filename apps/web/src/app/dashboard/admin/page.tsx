'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import dynamic from 'next/dynamic';

const AdminTerminal = dynamic(
  () =>
    import('@/components/features/terminal/admin-terminal').then((mod) => ({
      default: mod.AdminTerminal,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-black text-white">
        Loading terminal...
      </div>
    ),
  }
);

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

async function adminFetch(path: string, options?: RequestInit) {
  const { body, ...rest } = options || {};
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_URL}${path}`, {
    headers,
    ...rest,
    ...(body && { body }),
  });
  return res.json();
}

type InstanceStatus =
  | 'pending'
  | 'provisioning'
  | 'starting'
  | 'running'
  | 'stopping'
  | 'stopped'
  | 'error'
  | 'deprovisioning';

interface Instance {
  id: string;
  customerId: string;
  plan: string;
  status: InstanceStatus;
  serverId: string | null;
  serverIp: string | null;
  createdAt: string;
  errorMessage: string | null;
}

interface ProvisionProgress {
  step: string;
  percent: number;
  message: string;
}

const STATUS_COLORS: Record<InstanceStatus, string> = {
  pending: 'bg-yellow-500/20 text-yellow-400',
  provisioning: 'bg-blue-500/20 text-blue-400',
  starting: 'bg-blue-500/20 text-blue-400',
  running: 'bg-green-500/20 text-green-400',
  stopping: 'bg-orange-500/20 text-orange-400',
  stopped: 'bg-gray-500/20 text-gray-400',
  error: 'bg-red-500/20 text-red-400',
  deprovisioning: 'bg-orange-500/20 text-orange-400',
};

// --- Hetzner Raw Section (collapsed by default) ---

function HetznerRawSection() {
  interface Result {
    data: Record<string, unknown> | null;
    loading: boolean;
    error: string | null;
  }
  const emptyResult: Result = { data: null, loading: false, error: null };
  const [result, setResult] = useState<Result>(emptyResult);

  const [serverId, setServerId] = useState('');
  const [serverName, setServerName] = useState('');
  const [serverPlan, setServerPlan] = useState('starter');
  const [serverLocation, setServerLocation] = useState('fsn1');
  const [customerId, setCustomerId] = useState('');
  const [metricsType, setMetricsType] = useState('cpu');

  const [volumeId, setVolumeId] = useState('');
  const [volumeName, setVolumeName] = useState('');
  const [volumeSize, setVolumeSize] = useState('10');
  const [volumeServerId, setVolumeServerId] = useState('');

  const run = useCallback(async (_label: string, fn: () => Promise<unknown>) => {
    setResult({ data: null, loading: true, error: null });
    try {
      const data = await fn();
      setResult({ data: data as Record<string, unknown>, loading: false, error: null });
    } catch (err) {
      setResult({ data: null, loading: false, error: String(err) });
    }
  }, []);

  const inputClass =
    'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
  const selectClass = inputClass;
  const labelClass = 'text-sm font-medium text-muted-foreground';

  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Servers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Button
                size="sm"
                onClick={() => run('List Servers', () => adminFetch('/api/admin/hetzner/servers'))}
                disabled={result.loading}
              >
                List Servers
              </Button>
            </div>

            <div className="space-y-1">
              <label className={labelClass}>Get Server</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Server ID"
                  value={serverId}
                  onChange={(e) => setServerId(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Get Server', () => adminFetch(`/api/admin/hetzner/servers/${serverId}`))
                  }
                  disabled={result.loading || !serverId}
                >
                  Get
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <label className={labelClass}>Create Server</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className={inputClass}
                  placeholder="Name"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                />
                <input
                  className={inputClass}
                  placeholder="Customer ID"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                />
                <select
                  className={selectClass}
                  value={serverPlan}
                  onChange={(e) => setServerPlan(e.target.value)}
                >
                  <option value="starter">starter (cx23)</option>
                  <option value="pro">pro (cx33)</option>
                  <option value="enterprise">enterprise (cx43)</option>
                </select>
                <select
                  className={selectClass}
                  value={serverLocation}
                  onChange={(e) => setServerLocation(e.target.value)}
                >
                  <option value="fsn1">fsn1</option>
                  <option value="nbg1">nbg1</option>
                  <option value="hel1">hel1</option>
                  <option value="ash">ash</option>
                  <option value="hil">hil</option>
                </select>
                <Button
                  size="sm"
                  className="col-span-2"
                  onClick={() =>
                    run('Create Server', () =>
                      adminFetch('/api/admin/hetzner/servers', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: serverName,
                          plan: serverPlan,
                          location: serverLocation,
                          customerId,
                        }),
                      })
                    )
                  }
                  disabled={result.loading || !serverName || !customerId}
                >
                  Create
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <label className={labelClass}>Delete Server</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Server ID"
                  value={serverId}
                  onChange={(e) => setServerId(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    run('Delete Server', () =>
                      adminFetch(`/api/admin/hetzner/servers/${serverId}`, { method: 'DELETE' })
                    )
                  }
                  disabled={result.loading || !serverId}
                >
                  Delete
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <label className={labelClass}>Power Actions</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Server ID"
                  value={serverId}
                  onChange={(e) => setServerId(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Power On', () =>
                      adminFetch(`/api/admin/hetzner/servers/${serverId}/poweron`, {
                        method: 'POST',
                      })
                    )
                  }
                  disabled={result.loading || !serverId}
                >
                  On
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Power Off', () =>
                      adminFetch(`/api/admin/hetzner/servers/${serverId}/poweroff`, {
                        method: 'POST',
                      })
                    )
                  }
                  disabled={result.loading || !serverId}
                >
                  Off
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Reboot', () =>
                      adminFetch(`/api/admin/hetzner/servers/${serverId}/reboot`, {
                        method: 'POST',
                      })
                    )
                  }
                  disabled={result.loading || !serverId}
                >
                  Reboot
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <label className={labelClass}>Metrics</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Server ID"
                  value={serverId}
                  onChange={(e) => setServerId(e.target.value)}
                />
                <select
                  className={selectClass}
                  value={metricsType}
                  onChange={(e) => setMetricsType(e.target.value)}
                >
                  <option value="cpu">cpu</option>
                  <option value="disk">disk</option>
                  <option value="network">network</option>
                </select>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Metrics', () =>
                      adminFetch(
                        `/api/admin/hetzner/servers/${serverId}/metrics?type=${metricsType}`
                      )
                    )
                  }
                  disabled={result.loading || !serverId}
                >
                  Get
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Volumes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Button
                size="sm"
                onClick={() => run('List Volumes', () => adminFetch('/api/admin/hetzner/volumes'))}
                disabled={result.loading}
              >
                List Volumes
              </Button>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Get Volume</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Volume ID"
                  value={volumeId}
                  onChange={(e) => setVolumeId(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Get Volume', () => adminFetch(`/api/admin/hetzner/volumes/${volumeId}`))
                  }
                  disabled={result.loading || !volumeId}
                >
                  Get
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Create Volume</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Name"
                  value={volumeName}
                  onChange={(e) => setVolumeName(e.target.value)}
                />
                <input
                  className={inputClass}
                  placeholder="Size (GB)"
                  type="number"
                  value={volumeSize}
                  onChange={(e) => setVolumeSize(e.target.value)}
                />
                <input
                  className={inputClass}
                  placeholder="Server ID"
                  value={volumeServerId}
                  onChange={(e) => setVolumeServerId(e.target.value)}
                />
                <Button
                  size="sm"
                  onClick={() =>
                    run('Create Volume', () =>
                      adminFetch('/api/admin/hetzner/volumes', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: volumeName,
                          size: Number(volumeSize),
                          serverId: Number(volumeServerId),
                        }),
                      })
                    )
                  }
                  disabled={result.loading || !volumeName || !volumeSize || !volumeServerId}
                >
                  Create
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Delete Volume</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Volume ID"
                  value={volumeId}
                  onChange={(e) => setVolumeId(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    run('Delete Volume', () =>
                      adminFetch(`/api/admin/hetzner/volumes/${volumeId}`, { method: 'DELETE' })
                    )
                  }
                  disabled={result.loading || !volumeId}
                >
                  Delete
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Detach Volume</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="Volume ID"
                  value={volumeId}
                  onChange={(e) => setVolumeId(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run('Detach Volume', () =>
                      adminFetch(`/api/admin/hetzner/volumes/${volumeId}/detach`, {
                        method: 'POST',
                      })
                    )
                  }
                  disabled={result.loading || !volumeId}
                >
                  Detach
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Response</CardTitle>
        </CardHeader>
        <CardContent>
          {result.loading && <p className="text-sm text-muted-foreground">Loading...</p>}
          {result.error && (
            <pre className="rounded-md bg-destructive/10 p-4 text-sm text-destructive overflow-auto max-h-96">
              {result.error}
            </pre>
          )}
          {result.data && (
            <pre className="rounded-md bg-muted p-4 text-sm overflow-auto max-h-96">
              {JSON.stringify(result.data, null, 2)}
            </pre>
          )}
          {!result.loading && !result.error && !result.data && (
            <p className="text-sm text-muted-foreground">
              Run an operation above to see results here.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// --- Main Admin Page ---

export default function AdminPage() {
  const [tab, setTab] = useState<'instances' | 'hetzner'>('instances');
  const [instanceList, setInstanceList] = useState<Instance[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createPlan, setCreatePlan] = useState('starter');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Terminal state
  const [terminalInstanceId, setTerminalInstanceId] = useState<string | null>(null);

  // Provision progress tracking
  const [progressMap, setProgressMap] = useState<Record<string, ProvisionProgress>>({});
  const progressIntervals = useRef<Record<string, NodeJS.Timeout>>({});

  const fetchInstances = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/instances');
      if (res.success) {
        setInstanceList(res.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh instance list every 5s
  useEffect(() => {
    fetchInstances();
    const interval = setInterval(fetchInstances, 5000);
    return () => clearInterval(interval);
  }, [fetchInstances]);

  // Poll provision progress for in-progress instances
  const pollProgress = useCallback((instanceId: string) => {
    // Don't start duplicate polling
    if (progressIntervals.current[instanceId]) return;

    const poll = async () => {
      try {
        const res = await adminFetch(`/api/admin/instances/${instanceId}/provision-status`);
        if (res.success && res.data) {
          setProgressMap((prev) => ({ ...prev, [instanceId]: res.data }));
          if (res.data.step === 'complete' || res.data.step === 'error') {
            clearInterval(progressIntervals.current[instanceId]);
            delete progressIntervals.current[instanceId];
          }
        }
      } catch {
        // ignore
      }
    };

    poll();
    progressIntervals.current[instanceId] = setInterval(poll, 3000);
  }, []);

  // Cleanup progress intervals on unmount
  useEffect(() => {
    return () => {
      Object.values(progressIntervals.current).forEach(clearInterval);
    };
  }, []);

  // Start polling for any provisioning instances
  useEffect(() => {
    for (const inst of instanceList) {
      if (['pending', 'provisioning', 'starting'].includes(inst.status)) {
        pollProgress(inst.id);
      }
    }
  }, [instanceList, pollProgress]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      await adminFetch('/api/admin/instances', {
        method: 'POST',
        body: JSON.stringify({ plan: createPlan }),
      });
      await fetchInstances();
    } catch {
      // ignore
    } finally {
      setCreating(false);
    }
  };

  const handleAction = async (instanceId: string, action: 'start' | 'stop' | 'reboot') => {
    setActionLoading(`${instanceId}:${action}`);
    try {
      await adminFetch(`/api/admin/instances/${instanceId}/${action}`, { method: 'POST' });
      await fetchInstances();
    } catch {
      // ignore
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (instanceId: string) => {
    setActionLoading(`${instanceId}:delete`);
    try {
      await adminFetch(`/api/admin/instances/${instanceId}`, { method: 'DELETE' });
      if (terminalInstanceId === instanceId) {
        setTerminalInstanceId(null);
      }
      await fetchInstances();
    } catch {
      // ignore
    } finally {
      setActionLoading(null);
    }
  };

  const isProvisioning = (status: InstanceStatus) =>
    ['pending', 'provisioning', 'starting'].includes(status);

  const selectClass =
    'flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        <p className="text-muted-foreground">
          E2E testing: provision, manage, and connect to instances
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 border-b pb-2">
        <Button
          variant={tab === 'instances' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setTab('instances')}
        >
          Instance Management
        </Button>
        <Button
          variant={tab === 'hetzner' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setTab('hetzner')}
        >
          Hetzner Raw API
        </Button>
      </div>

      {tab === 'instances' && (
        <div className="space-y-6">
          {/* Create Instance */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Create Instance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <select
                  className={selectClass}
                  value={createPlan}
                  onChange={(e) => setCreatePlan(e.target.value)}
                >
                  <option value="starter">Starter (cx22)</option>
                  <option value="pro">Pro (cx32)</option>
                  <option value="enterprise">Enterprise (cx42)</option>
                </select>
                <Button onClick={handleCreate} disabled={creating}>
                  {creating ? 'Creating...' : 'Create Instance'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Instance List */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">
                Instances {instanceList.length > 0 && `(${instanceList.length})`}
              </CardTitle>
              <Button size="sm" variant="ghost" onClick={fetchInstances} disabled={loading}>
                {loading ? 'Refreshing...' : 'Refresh'}
              </Button>
            </CardHeader>
            <CardContent>
              {instanceList.length === 0 ? (
                <p className="text-sm text-muted-foreground">No instances yet. Create one above.</p>
              ) : (
                <div className="space-y-3">
                  {instanceList.map((inst) => {
                    const progress = progressMap[inst.id];
                    const provisioning = isProvisioning(inst.status);

                    return (
                      <div key={inst.id} className="rounded-lg border p-4 space-y-3">
                        {/* Header row */}
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[inst.status]}`}
                            >
                              {inst.status}
                            </span>
                            <span className="text-sm font-mono truncate" title={inst.id}>
                              {inst.id.slice(0, 8)}...
                            </span>
                            <span className="text-xs text-muted-foreground">{inst.plan}</span>
                            {inst.serverIp && (
                              <span className="text-xs font-mono text-muted-foreground">
                                {inst.serverIp}
                              </span>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2 shrink-0">
                            {inst.status === 'running' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setTerminalInstanceId(inst.id)}
                                >
                                  Terminal
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleAction(inst.id, 'stop')}
                                  disabled={actionLoading === `${inst.id}:stop`}
                                >
                                  Stop
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => handleAction(inst.id, 'reboot')}
                                  disabled={actionLoading === `${inst.id}:reboot`}
                                >
                                  Reboot
                                </Button>
                              </>
                            )}
                            {inst.status === 'stopped' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleAction(inst.id, 'start')}
                                disabled={actionLoading === `${inst.id}:start`}
                              >
                                Start
                              </Button>
                            )}
                            {!['deprovisioning'].includes(inst.status) && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDelete(inst.id)}
                                disabled={actionLoading === `${inst.id}:delete`}
                              >
                                Delete
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Provision progress */}
                        {provisioning && progress && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs text-muted-foreground">
                              <span>{progress.message}</span>
                              <span>{progress.percent}%</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-blue-500 transition-all duration-500"
                                style={{ width: `${Math.max(0, progress.percent)}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Error message */}
                        {inst.status === 'error' && inst.errorMessage && (
                          <p className="text-xs text-red-400">{inst.errorMessage}</p>
                        )}

                        {/* Meta */}
                        <div className="text-xs text-muted-foreground">
                          Created: {new Date(inst.createdAt).toLocaleString()}
                          {inst.serverId && <> &middot; Server: {inst.serverId}</>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Terminal Panel */}
          {terminalInstanceId && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">
                  Terminal &mdash; {terminalInstanceId.slice(0, 8)}...
                </CardTitle>
                <Button size="sm" variant="ghost" onClick={() => setTerminalInstanceId(null)}>
                  Close
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="h-[500px]">
                  <AdminTerminal
                    instanceId={terminalInstanceId}
                    onDisconnect={() => setTerminalInstanceId(null)}
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === 'hetzner' && <HetznerRawSection />}
    </div>
  );
}
