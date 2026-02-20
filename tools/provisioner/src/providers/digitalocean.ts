import type { Result } from '@shikigami/types';
import { err, ok } from '@shikigami/types';
import type {
  CloudProvider,
  ProvisionJob,
  ServerInfo,
  ServerSpec,
  SnapshotInfo,
} from './interface.js';

/**
 * Map DigitalOcean-specific droplet status strings to the generic status enum.
 */
function mapDigitalOceanStatus(status: string): ServerInfo['status'] {
  switch (status) {
    case 'new':
      return 'initializing';
    case 'active':
      return 'running';
    case 'off':
      return 'off';
    case 'archive':
      return 'off';
    default:
      return 'unknown';
  }
}

/**
 * Map DigitalOcean action status to ProvisionJob status.
 */
function mapDigitalOceanActionStatus(status: string): ProvisionJob['status'] {
  switch (status) {
    case 'in-progress':
      return 'running';
    case 'completed':
      return 'success';
    case 'errored':
      return 'error';
    default:
      return 'running';
  }
}

/**
 * DigitalOcean implementation of the CloudProvider interface.
 *
 * Uses the DigitalOcean REST API (https://api.digitalocean.com/v2).
 * Servers map to Droplets, labels map to tags.
 * All methods return Result<T> and never throw exceptions.
 */
export class DigitalOceanProvider implements CloudProvider {
  readonly name = 'digitalocean';
  private readonly baseUrl = 'https://api.digitalocean.com/v2';
  private readonly headers: Record<string, string>;

  constructor(apiToken: string) {
    this.headers = {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    };
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<Result<T>> {
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: this.headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const errorMessage =
          (errorBody as { message?: string })?.message ??
          `HTTP ${response.status}`;
        return err('PROVIDER_ERROR', `DigitalOcean API error: ${errorMessage}`);
      }

      // DELETE responses may return 204 No Content
      if (response.status === 204) {
        return ok(undefined as T);
      }

      const data = await response.json();
      return ok(data as T);
    } catch (error) {
      return err(
        'PROVIDER_UNREACHABLE',
        `Failed to reach DigitalOcean API: ${(error as Error).message}`,
      );
    }
  }

  async createServer(spec: ServerSpec): Promise<Result<ProvisionJob>> {
    // Convert labels to DO tags (key:value format)
    const tags = Object.entries(spec.labels).map(([k, v]) => `${k}:${v}`);

    const body: Record<string, unknown> = {
      name: spec.name,
      region: spec.region,
      size: 's-2vcpu-4gb',
      ssh_keys: spec.sshKeyIds,
      tags,
    };

    // Use snapshot if provided, otherwise use default Ubuntu image
    if (spec.snapshotId) {
      body.image = Number(spec.snapshotId);
    } else {
      body.image = 'ubuntu-24-04-x64';
    }

    if (spec.userData) {
      body.user_data = spec.userData;
    }

    type DOCreateResponse = {
      droplet: { id: number };
      links: {
        actions: Array<{ id: number; status: string }>;
      };
    };

    const result = await this.request<DOCreateResponse>(
      'POST',
      '/droplets',
      body,
    );

    if (!result.ok) {
      return result;
    }

    const action = result.data.links.actions[0];
    return ok({
      jobId: action ? String(action.id) : '',
      serverId: String(result.data.droplet.id),
      status: action ? mapDigitalOceanActionStatus(action.status) : 'running',
    });
  }

  async deleteServer(serverId: string): Promise<Result<ProvisionJob>> {
    const result = await this.request<void>('DELETE', `/droplets/${serverId}`);

    if (!result.ok) {
      return result;
    }

    // DigitalOcean DELETE returns 204 with no body; there's no action ID
    return ok({
      jobId: '',
      serverId,
      status: 'success' as const,
    });
  }

  async rebuildServer(
    serverId: string,
    snapshotId: string,
  ): Promise<Result<ProvisionJob>> {
    type DORebuildResponse = {
      action: { id: number; status: string };
    };

    const result = await this.request<DORebuildResponse>(
      'POST',
      `/droplets/${serverId}/actions`,
      { type: 'rebuild', image: Number(snapshotId) },
    );

    if (!result.ok) {
      return result;
    }

    return ok({
      jobId: String(result.data.action.id),
      serverId,
      status: mapDigitalOceanActionStatus(result.data.action.status),
    });
  }

  async getServer(serverId: string): Promise<Result<ServerInfo>> {
    type DODropletResponse = {
      droplet: {
        id: number;
        name: string;
        status: string;
        networks: {
          v4: Array<{ ip_address: string; type: string }>;
          v6: Array<{ ip_address: string; type: string }>;
        };
        region: { slug: string };
        created_at: string;
      };
    };

    const result = await this.request<DODropletResponse>(
      'GET',
      `/droplets/${serverId}`,
    );

    if (!result.ok) {
      return result;
    }

    const droplet = result.data.droplet;
    const publicIpv4 =
      droplet.networks.v4.find((n) => n.type === 'public')?.ip_address ?? '';
    const publicIpv6 =
      droplet.networks.v6.find((n) => n.type === 'public')?.ip_address ?? '';

    return ok({
      id: String(droplet.id),
      name: droplet.name,
      status: mapDigitalOceanStatus(droplet.status),
      ipv4: publicIpv4,
      ipv6: publicIpv6,
      region: droplet.region.slug,
      createdAt: droplet.created_at,
    });
  }

  async listServers(
    labels?: Record<string, string>,
  ): Promise<Result<ServerInfo[]>> {
    // DigitalOcean filters by tag_name query parameter
    let path = '/droplets';
    if (labels && Object.keys(labels).length > 0) {
      // DO only supports filtering by a single tag at a time
      const [firstKey, firstValue] = Object.entries(labels)[0];
      const tag = `${firstKey}:${firstValue}`;
      path = `/droplets?tag_name=${encodeURIComponent(tag)}`;
    }

    type DOListResponse = {
      droplets: Array<{
        id: number;
        name: string;
        status: string;
        networks: {
          v4: Array<{ ip_address: string; type: string }>;
          v6: Array<{ ip_address: string; type: string }>;
        };
        region: { slug: string };
        created_at: string;
      }>;
    };

    const result = await this.request<DOListResponse>('GET', path);

    if (!result.ok) {
      return result;
    }

    const servers = result.data.droplets.map((droplet) => {
      const publicIpv4 =
        droplet.networks.v4.find((n) => n.type === 'public')?.ip_address ?? '';
      const publicIpv6 =
        droplet.networks.v6.find((n) => n.type === 'public')?.ip_address ?? '';

      return {
        id: String(droplet.id),
        name: droplet.name,
        status: mapDigitalOceanStatus(droplet.status) as ServerInfo['status'],
        ipv4: publicIpv4,
        ipv6: publicIpv6,
        region: droplet.region.slug,
        createdAt: droplet.created_at,
      };
    });

    return ok(servers);
  }

  async getJobStatus(jobId: string): Promise<Result<ProvisionJob>> {
    // DigitalOcean actions are global (not per-droplet) when accessed by ID
    type DOActionResponse = {
      action: {
        id: number;
        status: string;
        resource_id: number;
        resource_type: string;
      };
    };

    const result = await this.request<DOActionResponse>(
      'GET',
      `/actions/${jobId}`,
    );

    if (!result.ok) {
      return result;
    }

    const action = result.data.action;
    return ok({
      jobId: String(action.id),
      serverId:
        action.resource_type === 'droplet' ? String(action.resource_id) : '',
      status: mapDigitalOceanActionStatus(action.status),
    });
  }

  async createSnapshot(
    serverId: string,
    description: string,
  ): Promise<Result<SnapshotInfo>> {
    type DOSnapshotActionResponse = {
      action: { id: number; status: string };
    };

    // DigitalOcean creates snapshots via droplet actions
    const actionResult = await this.request<DOSnapshotActionResponse>(
      'POST',
      `/droplets/${serverId}/actions`,
      { type: 'snapshot', name: description },
    );

    if (!actionResult.ok) {
      return actionResult;
    }

    // Return snapshot info with the action ID as a placeholder
    // The actual snapshot ID is available after the action completes
    return ok({
      id: String(actionResult.data.action.id),
      description,
      createdAt: new Date().toISOString(),
      imageSize: 0,
    });
  }

  async deleteSnapshot(snapshotId: string): Promise<Result<void>> {
    return this.request<void>('DELETE', `/snapshots/${snapshotId}`);
  }
}
