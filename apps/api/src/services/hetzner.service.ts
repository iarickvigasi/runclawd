import type { PlanConfig } from '@clawdbot/config';
import { ServiceUnavailableError } from '../lib/errors.js';

interface HetznerConfig {
  apiToken: string;
  imageId: string;
}

interface CreateServerOptions {
  name: string;
  plan: PlanConfig;
  location?: string;
  userData: string;
  sshKeyIds?: number[];
}

interface CreateVolumeOptions {
  name: string;
  size: number;
  location?: string;
  serverId: number;
}

interface HetznerServer {
  id: number;
  name: string;
  status: string;
  public_net: {
    ipv4: {
      ip: string;
    };
    ipv6: {
      ip: string;
    };
  };
}

interface HetznerVolume {
  id: number;
  name: string;
  size: number;
  status: string;
}

export class HetznerService {
  private baseUrl = 'https://api.hetzner.cloud/v1';
  private apiToken: string;
  private imageId: string;

  constructor(config: HetznerConfig) {
    this.apiToken = config.apiToken;
    this.imageId = config.imageId;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new ServiceUnavailableError(
        `Hetzner API error: ${error.error?.message || response.statusText}`,
        response.status
      );
    }

    return response.json() as Promise<T>;
  }

  async listServers(): Promise<HetznerServer[]> {
    const response = await this.request<{ servers: HetznerServer[] }>(
      'GET',
      '/servers?label_selector=service=openclaw'
    );
    return response.servers;
  }

  async listVolumes(): Promise<HetznerVolume[]> {
    const response = await this.request<{ volumes: HetznerVolume[] }>(
      'GET',
      '/volumes?label_selector=service=openclaw'
    );
    return response.volumes;
  }

  async createServer(options: CreateServerOptions): Promise<HetznerServer> {
    const { name, plan, location = 'hel1', userData, sshKeyIds } = options;

    const body: Record<string, unknown> = {
      name,
      server_type: plan.hetzner.serverType,
      location,
      image: this.imageId,
      user_data: userData,
      start_after_create: true,
      labels: {
        service: 'openclaw',
        plan: plan.id,
      },
    };

    if (sshKeyIds && sshKeyIds.length > 0) {
      body.ssh_keys = sshKeyIds;
    }

    const response = await this.request<{ server: HetznerServer }>('POST', '/servers', body);

    return response.server;
  }

  async createSshKey(name: string, publicKey: string): Promise<number> {
    const response = await this.request<{ ssh_key: { id: number } }>('POST', '/ssh_keys', {
      name,
      public_key: publicKey,
    });
    return response.ssh_key.id;
  }

  async deleteSshKey(sshKeyId: number): Promise<void> {
    await this.request('DELETE', `/ssh_keys/${sshKeyId}`);
  }

  async getServer(serverId: number): Promise<HetznerServer | null> {
    try {
      const response = await this.request<{ server: HetznerServer }>('GET', `/servers/${serverId}`);
      return response.server;
    } catch (error) {
      if (error instanceof ServiceUnavailableError && error.httpStatus === 404) {
        return null;
      }
      throw error;
    }
  }

  async deleteServer(serverId: number): Promise<void> {
    await this.request('DELETE', `/servers/${serverId}`);
  }

  async powerOnServer(serverId: number): Promise<void> {
    await this.request('POST', `/servers/${serverId}/actions/poweron`);
  }

  async powerOffServer(serverId: number): Promise<void> {
    await this.request('POST', `/servers/${serverId}/actions/poweroff`);
  }

  async rebootServer(serverId: number): Promise<void> {
    await this.request('POST', `/servers/${serverId}/actions/reboot`);
  }

  async createVolume(options: CreateVolumeOptions): Promise<HetznerVolume> {
    const { name, size, location = 'hel1', serverId } = options;

    const response = await this.request<{ volume: HetznerVolume }>('POST', '/volumes', {
      name,
      size,
      location,
      server: serverId,
      format: 'ext4',
      automount: true,
      labels: {
        service: 'openclaw',
      },
    });

    return response.volume;
  }

  async getVolume(volumeId: number): Promise<HetznerVolume | null> {
    try {
      const response = await this.request<{ volume: HetznerVolume }>('GET', `/volumes/${volumeId}`);
      return response.volume;
    } catch (error) {
      if (error instanceof ServiceUnavailableError && error.httpStatus === 404) {
        return null;
      }
      throw error;
    }
  }

  async deleteVolume(volumeId: number): Promise<void> {
    await this.request('DELETE', `/volumes/${volumeId}`);
  }

  async detachVolume(volumeId: number): Promise<void> {
    await this.request('POST', `/volumes/${volumeId}/actions/detach`);
  }

  async getServerMetrics(
    serverId: number,
    type: 'cpu' | 'disk' | 'network'
  ): Promise<Record<string, unknown>> {
    const end = new Date().toISOString();
    const start = new Date(Date.now() - 60 * 60 * 1000).toISOString(); // Last hour

    const response = await this.request<{ metrics: Record<string, unknown> }>(
      'GET',
      `/servers/${serverId}/metrics?type=${type}&start=${start}&end=${end}`
    );

    return response.metrics;
  }
}
