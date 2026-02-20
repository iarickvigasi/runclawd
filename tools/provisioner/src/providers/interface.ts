import type { Result } from '@shikigami/types';

/**
 * Specification for creating a new server.
 */
export interface ServerSpec {
  /** Human-readable server name */
  name: string;
  /** Cloud provider region identifier */
  region: string;
  /** SSH key IDs to inject into the server */
  sshKeyIds: string[];
  /** Arbitrary key-value labels/tags for the server */
  labels: Record<string, string>;
  /** Optional cloud-init user data script */
  userData?: string;
  /** Optional snapshot ID to create from (overrides default image) */
  snapshotId?: string;
}

/**
 * Information about a provisioned server.
 */
export interface ServerInfo {
  /** Provider-specific server ID */
  id: string;
  /** Human-readable server name */
  name: string;
  /** Normalized server status */
  status:
    | 'initializing'
    | 'running'
    | 'stopping'
    | 'off'
    | 'deleting'
    | 'rebuilding'
    | 'unknown';
  /** Public IPv4 address */
  ipv4: string;
  /** Public IPv6 address */
  ipv6: string;
  /** Cloud provider region identifier */
  region: string;
  /** ISO 8601 creation timestamp */
  createdAt: string;
}

/**
 * Asynchronous provisioning job for tracking long-running operations.
 */
export interface ProvisionJob {
  /** Provider action/job ID */
  jobId: string;
  /** Server ID this job operates on */
  serverId: string;
  /** Current job status */
  status: 'running' | 'success' | 'error';
}

/**
 * Information about a server snapshot/image.
 */
export interface SnapshotInfo {
  /** Provider-specific snapshot ID */
  id: string;
  /** Human-readable description */
  description: string;
  /** ISO 8601 creation timestamp */
  createdAt: string;
  /** Image size in GB */
  imageSize: number;
}

/**
 * Cloud provider abstraction interface.
 *
 * All provider-specific logic is encapsulated behind this contract.
 * Route handlers call provider methods without knowing which
 * cloud provider is being used.
 *
 * All methods return Result<T> -- they never throw exceptions.
 */
export interface CloudProvider {
  /** Provider name for logging and identification */
  readonly name: string;

  /** Create a new server from the given spec. Returns a job for async tracking. */
  createServer(spec: ServerSpec): Promise<Result<ProvisionJob>>;

  /** Delete a server by ID. Returns a job for async tracking. */
  deleteServer(serverId: string): Promise<Result<ProvisionJob>>;

  /** Rebuild a server from a snapshot. Returns a job for async tracking. */
  rebuildServer(
    serverId: string,
    snapshotId: string,
  ): Promise<Result<ProvisionJob>>;

  /** Get current server information by ID. */
  getServer(serverId: string): Promise<Result<ServerInfo>>;

  /** List servers, optionally filtered by labels. */
  listServers(labels?: Record<string, string>): Promise<Result<ServerInfo[]>>;

  /** Get the status of an async provisioning job. */
  getJobStatus(jobId: string): Promise<Result<ProvisionJob>>;

  /** Create a snapshot of a server. */
  createSnapshot(
    serverId: string,
    description: string,
  ): Promise<Result<SnapshotInfo>>;

  /** Delete a snapshot by ID. */
  deleteSnapshot(snapshotId: string): Promise<Result<void>>;
}
