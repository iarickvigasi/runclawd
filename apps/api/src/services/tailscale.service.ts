import { ServiceUnavailableError } from '../lib/errors.js';

interface TailscaleConfig {
  apiKey: string;
  tailnet: string;
}

interface AuthKeyOptions {
  description: string;
  expirySeconds?: number;
  ephemeral?: boolean;
  preauthorized?: boolean;
  tags?: string[];
}

interface AuthKey {
  id: string;
  key: string;
  description: string;
  created: string;
  expires: string;
}

interface Device {
  id: string;
  name: string;
  hostname: string;
  addresses: string[];
  online: boolean;
  lastSeen: string;
}

export class TailscaleService {
  private baseUrl = 'https://api.tailscale.com/api/v2';
  private apiKey: string;
  private tailnet: string;

  constructor(config: TailscaleConfig) {
    this.apiKey = config.apiKey;
    this.tailnet = config.tailnet;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.apiKey}:`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({})) as { message?: string };
      throw new ServiceUnavailableError(
        `Tailscale API error: ${error.message || response.statusText}`
      );
    }

    return response.json() as Promise<T>;
  }

  async createAuthKey(options: AuthKeyOptions): Promise<AuthKey> {
    const {
      description,
      expirySeconds = 86400, // 24 hours
      ephemeral = true,
      preauthorized = true,
      tags = ['tag:clawdbot-instance'],
    } = options;

    const response = await this.request<AuthKey>('POST', `/tailnet/${this.tailnet}/keys`, {
      capabilities: {
        devices: {
          create: {
            reusable: false,
            ephemeral,
            preauthorized,
            tags,
          },
        },
      },
      expirySeconds,
      description,
    });

    return response;
  }

  async getDevice(deviceId: string): Promise<Device | null> {
    try {
      const response = await this.request<Device>('GET', `/device/${deviceId}`);
      return response;
    } catch {
      return null;
    }
  }

  async getDeviceByHostname(hostname: string): Promise<Device | null> {
    const devices = await this.listDevices();
    return devices.find((d) => d.hostname === hostname) || null;
  }

  async listDevices(): Promise<Device[]> {
    const response = await this.request<{ devices: Device[] }>(
      'GET',
      `/tailnet/${this.tailnet}/devices`
    );
    return response.devices;
  }

  async deleteDevice(deviceId: string): Promise<void> {
    await this.request('DELETE', `/device/${deviceId}`);
  }

  async isDeviceOnline(hostname: string): Promise<boolean> {
    const device = await this.getDeviceByHostname(hostname);
    return device?.online ?? false;
  }

  async getDeviceIp(hostname: string): Promise<string | null> {
    const device = await this.getDeviceByHostname(hostname);
    if (!device || device.addresses.length === 0) {
      return null;
    }
    // Return first IPv4 address (Tailscale addresses start with 100.x.x.x)
    return device.addresses.find((addr) => addr.startsWith('100.')) || device.addresses[0];
  }
}
