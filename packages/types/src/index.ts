// User types
export interface User {
  id: string;
  clerkId: string;
  email: string;
  stripeCustomerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateUserInput = Pick<User, 'clerkId' | 'email'>;

// Instance types
export type InstanceStatus =
  | 'pending'
  | 'provisioning'
  | 'starting'
  | 'running'
  | 'stopping'
  | 'stopped'
  | 'error'
  | 'deprovisioning';

export type PlanType = 'starter' | 'pro' | 'enterprise';

export interface Instance {
  id: string;
  userId: string;
  customerId: string;
  plan: PlanType;
  status: InstanceStatus;
  serverId: string | null;
  volumeId: string | null;
  serverIp: string | null;
  sshPrivateKey: string | null;
  openclawToken: string | null;
  dashboardUrl: string | null;
  provisionedAt: Date | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateInstanceInput = Pick<Instance, 'userId' | 'customerId' | 'plan'>;

export interface InstanceWithMetrics extends Instance {
  metrics?: InstanceMetrics;
}

export interface InstanceMetrics {
  cpuPercent: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  uptimeSeconds: number;
}

// Subscription types
export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'trialing' | 'paused';

export interface Subscription {
  id: string;
  userId: string;
  instanceId: string;
  stripeSubscriptionId: string;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Activity log types
export type ActivityAction =
  | 'instance.created'
  | 'instance.started'
  | 'instance.stopped'
  | 'instance.restarted'
  | 'instance.deleted'
  | 'instance.provisioned'
  | 'instance.error'
  | 'terminal.connected'
  | 'terminal.disconnected'
  | 'backup.started'
  | 'backup.completed'
  | 'backup.failed';

export interface ActivityLog {
  id: string;
  instanceId: string;
  userId: string;
  action: ActivityAction;
  details: Record<string, unknown> | null;
  createdAt: Date;
}

// API request/response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

// Terminal types
export interface TerminalSession {
  instanceId: string;
  userId: string;
  connectedAt: Date;
}

// Billing types
export interface CheckoutSessionInput {
  plan: PlanType;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSessionResponse {
  url: string;
  sessionId: string;
}

// Provisioning progress types
export type ProvisioningStep =
  | 'queued'
  | 'creating_server'
  | 'creating_volume'
  | 'configuring_firewall'
  | 'installing_packages'
  | 'installing_docker'
  | 'connecting_network'
  | 'configuring_openclaw'
  | 'health_check'
  | 'complete'
  | 'error';

export interface ProvisioningProgress {
  instanceId: string;
  step: ProvisioningStep;
  percent: number;
  message: string;
  updatedAt: string;
  error?: string;
}

// Hetzner types
export interface HetznerServerConfig {
  name: string;
  serverType: string;
  location: string;
  image: string;
  sshKeys: string[];
  userData: string;
}

export interface HetznerVolumeConfig {
  name: string;
  size: number;
  location: string;
  format: string;
}
