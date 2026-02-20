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
 * Map Hetzner-specific server status strings to the generic status enum.
 */
function mapHetznerStatus(status: string): ServerInfo['status'] {
  switch (status) {
    case 'initializing':
      return 'initializing';
    case 'running':
      return 'running';
    case 'stopping':
      return 'stopping';
    case 'off':
      return 'off';
    case 'deleting':
      return 'deleting';
    case 'rebuilding':
      return 'rebuilding';
    case 'starting':
      return 'initializing';
    case 'migrating':
      return 'unknown';
    default:
      return 'unknown';
  }
}

/**
 * Map Hetzner action status to ProvisionJob status.
 */
function mapHetznerActionStatus(status: string): ProvisionJob['status'] {
  switch (status) {
    case 'running':
      return 'running';
    case 'success':
      return 'success';
    case 'error':
      return 'error';
    default:
      return 'running';
  }
}

/**
 * Hetzner Cloud implementation of the CloudProvider interface.
 *
 * Uses the Hetzner Cloud REST API (https://api.hetzner.cloud/v1).
 * All methods return Result<T> and never throw exceptions.
 */
export class HetznerProvider implements CloudProvider {
  readonly name = 'hetzner';
  private readonly baseUrl = 'https://api.hetzner.cloud/v1';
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
          (errorBody as { error?: { message?: string } })?.error?.message ??
          `HTTP ${response.status}`;
        return err('PROVIDER_ERROR', `Hetzner API error: ${errorMessage}`);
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
        `Failed to reach Hetzner API: ${(error as Error).message}`,
      );
    }
  }

  async createServer(spec: ServerSpec): Promise<Result<ProvisionJob>> {
    const body: Record<string, unknown> = {
      name: spec.name,
      server_type: 'cx22',
      location: spec.region,
      ssh_keys: spec.sshKeyIds.map(Number),
      labels: spec.labels,
      start_after_create: true,
    };

    // Use snapshot if provided, otherwise use default Ubuntu image
    if (spec.snapshotId) {
      body.image = Number(spec.snapshotId);
    } else {
      body.image = 'ubuntu-24.04';
    }

    if (spec.userData) {
      body.user_data = spec.userData;
    }

    type HetznerCreateResponse = {
      server: { id: number };
      action: { id: number; status: string };
    };

    const result = await this.request<HetznerCreateResponse>(
      'POST',
      '/servers',
      body,
    );

    if (!result.ok) {
      return result;
    }

    return ok({
      jobId: String(result.data.action.id),
      serverId: String(result.data.server.id),
      status: mapHetznerActionStatus(result.data.action.status),
    });
  }

  async deleteServer(serverId: string): Promise<Result<ProvisionJob>> {
    type HetznerDeleteResponse = {
      action: { id: number; status: string };
    };

    const result = await this.request<HetznerDeleteResponse>(
      'DELETE',
      `/servers/${serverId}`,
    );

    if (!result.ok) {
      return result;
    }

    return ok({
      jobId: String(result.data.action.id),
      serverId,
      status: mapHetznerActionStatus(result.data.action.status),
    });
  }

  async rebuildServer(
    serverId: string,
    snapshotId: string,
  ): Promise<Result<ProvisionJob>> {
    type HetznerRebuildResponse = {
      action: { id: number; status: string };
    };

    const result = await this.request<HetznerRebuildResponse>(
      'POST',
      `/servers/${serverId}/actions/rebuild`,
      { image: Number(snapshotId) },
    );

    if (!result.ok) {
      return result;
    }

    return ok({
      jobId: String(result.data.action.id),
      serverId,
      status: mapHetznerActionStatus(result.data.action.status),
    });
  }

  async getServer(serverId: string): Promise<Result<ServerInfo>> {
    type HetznerServerResponse = {
      server: {
        id: number;
        name: string;
        status: string;
        public_net: {
          ipv4: { ip: string };
          ipv6: { ip: string };
        };
        datacenter: { location: { name: string } };
        created: string;
      };
    };

    const result = await this.request<HetznerServerResponse>(
      'GET',
      `/servers/${serverId}`,
    );

    if (!result.ok) {
      return result;
    }

    const server = result.data.server;
    return ok({
      id: String(server.id),
      name: server.name,
      status: mapHetznerStatus(server.status),
      ipv4: server.public_net.ipv4.ip,
      ipv6: server.public_net.ipv6.ip,
      region: server.datacenter.location.name,
      createdAt: server.created,
    });
  }

  async listServers(
    labels?: Record<string, string>,
  ): Promise<Result<ServerInfo[]>> {
    let path = '/servers';
    if (labels && Object.keys(labels).length > 0) {
      const selector = Object.entries(labels)
        .map(([k, v]) => `${k}=${v}`)
        .join(',');
      path = `/servers?label_selector=${encodeURIComponent(selector)}`;
    }

    type HetznerListResponse = {
      servers: Array<{
        id: number;
        name: string;
        status: string;
        public_net: {
          ipv4: { ip: string };
          ipv6: { ip: string };
        };
        datacenter: { location: { name: string } };
        created: string;
      }>;
    };

    const result = await this.request<HetznerListResponse>('GET', path);

    if (!result.ok) {
      return result;
    }

    const servers = result.data.servers.map((server) => ({
      id: String(server.id),
      name: server.name,
      status: mapHetznerStatus(server.status) as ServerInfo['status'],
      ipv4: server.public_net.ipv4.ip,
      ipv6: server.public_net.ipv6.ip,
      region: server.datacenter.location.name,
      createdAt: server.created,
    }));

    return ok(servers);
  }

  async getJobStatus(jobId: string): Promise<Result<ProvisionJob>> {
    type HetznerActionResponse = {
      action: {
        id: number;
        status: string;
        resources: Array<{ id: number; type: string }>;
      };
    };

    const result = await this.request<HetznerActionResponse>(
      'GET',
      `/actions/${jobId}`,
    );

    if (!result.ok) {
      return result;
    }

    const action = result.data.action;
    const serverResource = action.resources.find((r) => r.type === 'server');

    return ok({
      jobId: String(action.id),
      serverId: serverResource ? String(serverResource.id) : '',
      status: mapHetznerActionStatus(action.status),
    });
  }

  async createSnapshot(
    serverId: string,
    description: string,
  ): Promise<Result<SnapshotInfo>> {
    type HetznerSnapshotResponse = {
      image: {
        id: number;
        description: string;
        created: string;
        image_size: number;
      };
    };

    const result = await this.request<HetznerSnapshotResponse>(
      'POST',
      `/servers/${serverId}/actions/create_image`,
      { type: 'snapshot', description },
    );

    if (!result.ok) {
      return result;
    }

    const image = result.data.image;
    return ok({
      id: String(image.id),
      description: image.description,
      createdAt: image.created,
      imageSize: image.image_size,
    });
  }

  async deleteSnapshot(snapshotId: string): Promise<Result<void>> {
    return this.request<void>('DELETE', `/images/${snapshotId}`);
  }
}
