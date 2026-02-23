import { type Result, err, ok } from '@shikigami/types';

/**
 * HTTP client for calling the provisioner tool (hub-and-spoke pattern).
 * The API service is the hub; the provisioner is a spoke tool.
 * All methods return Result<T> -- never throw.
 */
export class ProvisionerClient {
  private readonly baseUrl: string;
  private readonly authSecret: string;

  constructor(baseUrl: string, authSecret: string) {
    // Strip trailing slash for consistent URL construction
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.authSecret = authSecret;
  }

  /**
   * Create a new server via the provisioner tool.
   */
  async createServer(spec: {
    name: string;
    region: string;
    sshKeyIds: string[];
    snapshotId: string;
    labels: Record<string, string>;
    userData?: string;
  }): Promise<Result<{ jobId: string; serverId: string }>> {
    return this.request<{ jobId: string; serverId: string }>(
      'POST',
      '/servers',
      spec,
    );
  }

  /**
   * Get the status of an async provisioning job.
   */
  async getJobStatus(
    jobId: string,
  ): Promise<
    Result<{
      jobId: string;
      serverId: string;
      status: 'running' | 'success' | 'error';
    }>
  > {
    return this.request<{
      jobId: string;
      serverId: string;
      status: 'running' | 'success' | 'error';
    }>('GET', `/jobs/${jobId}`);
  }

  /**
   * Get server information by ID.
   */
  async getServer(
    serverId: string,
  ): Promise<Result<{ id: string; ipv4: string; status: string }>> {
    return this.request<{ id: string; ipv4: string; status: string }>(
      'GET',
      `/servers/${serverId}`,
    );
  }

  /**
   * Delete a server by ID.
   */
  async deleteServer(
    serverId: string,
  ): Promise<Result<{ jobId: string; serverId: string }>> {
    return this.request<{ jobId: string; serverId: string }>(
      'DELETE',
      `/servers/${serverId}`,
    );
  }

  /**
   * Internal HTTP request helper with Result pattern.
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<Result<T>> {
    try {
      const url = `${this.baseUrl}${path}`;
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.authSecret}`,
        'Content-Type': 'application/json',
      };

      const init: RequestInit = {
        method,
        headers,
      };

      if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        init.body = JSON.stringify(body);
      }

      const response = await fetch(url, init);

      if (!response.ok) {
        const text = await response.text().catch(() => 'Unknown error');
        return err(
          'PROVISIONER_ERROR',
          `Provisioner returned ${response.status}: ${text}`,
        );
      }

      const data = (await response.json()) as { ok: boolean; data?: T; error?: { code: string; message: string } };

      if (!data.ok) {
        return err(
          data.error?.code ?? 'PROVISIONER_ERROR',
          data.error?.message ?? 'Unknown provisioner error',
        );
      }

      return ok(data.data as T);
    } catch (error) {
      return err(
        'PROVISIONER_UNREACHABLE',
        `Failed to reach provisioner: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
