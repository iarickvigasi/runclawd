import { ServiceUnavailableError } from '../lib/errors.js';

interface ProvisionerConfig {
  baseUrl: string;
  authToken: string;
}

// Matches Go Job struct JSON response (from provisioner/internal/provisioner/job.go)
export interface ProvisionerJob {
  instance_id: string;
  status: 'pending' | 'running' | 'done' | 'error' | 'deprovisioning';
  step: string;
  percent: number;
  message: string;
  server_id?: string;
  volume_id?: string;
  ssh_key_id?: string;
  public_ip?: string;
  ssh_private_key?: string;
  token?: string;
  dashboard_url?: string;
  error?: string;
  updated_at: string;
}

export interface ProvisionRequest {
  instanceId: string;
  serverType: string;
  region: string;
  volumeSize: number;
  userData: string;
}

export class ProvisionerService {
  private baseUrl: string;
  private authToken: string;

  constructor(config: ProvisionerConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.authToken = config.authToken;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.authToken}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { error?: string };
      throw new ServiceUnavailableError(
        `Provisioner API error: ${error.error || response.statusText}`,
        response.status
      );
    }

    if (response.status === 204) return {} as T;
    return response.json() as Promise<T>;
  }

  async provision(req: ProvisionRequest): Promise<{ instance_id: string; status: string }> {
    return this.request<{ instance_id: string; status: string }>('POST', '/provision', {
      instance_id: req.instanceId,
      server_type: req.serverType,
      region: req.region,
      volume_size: req.volumeSize,
      user_data: req.userData,
    });
  }

  async getStatus(instanceId: string): Promise<ProvisionerJob> {
    return this.request<ProvisionerJob>('GET', `/provision/${instanceId}/status`);
  }

  async deprovision(instanceId: string): Promise<{ instance_id: string; status: string }> {
    return this.request<{ instance_id: string; status: string }>(
      'DELETE',
      `/provision/${instanceId}`
    );
  }

  async health(): Promise<{ status: string; version: string }> {
    return this.request<{ status: string; version: string }>('GET', '/health');
  }
}
