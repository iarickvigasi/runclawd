import Cloudflare from 'cloudflare';
import { type Result, err, ok } from '@shikigami/types';

let client: Cloudflare | null = null;

function getClient(apiToken: string): Cloudflare {
  if (!client) {
    client = new Cloudflare({ apiToken });
  }
  return client;
}

export interface DnsRecordConfig {
  apiToken: string;
  zoneId: string;
  subdomain: string;
  ipv4: string;
  baseDomain: string;
}

/**
 * Create a Cloudflare DNS A record pointing a subdomain to a VPS IP.
 * Uses DNS-only mode (gray cloud / no proxy) per user decision.
 */
export async function createDnsARecord(
  config: DnsRecordConfig,
): Promise<Result<{ recordId: string }>> {
  const { apiToken, zoneId, subdomain, ipv4, baseDomain } = config;

  if (!apiToken) {
    return err(
      'DNS_CONFIG_MISSING',
      'CLOUDFLARE_API_TOKEN is not configured',
    );
  }
  if (!zoneId) {
    return err(
      'DNS_CONFIG_MISSING',
      'CLOUDFLARE_ZONE_ID is not configured',
    );
  }

  try {
    const cf = getClient(apiToken);
    const record = await cf.dns.records.create({
      zone_id: zoneId,
      type: 'A',
      name: `${subdomain}.${baseDomain}`,
      content: ipv4,
      ttl: 60, // Minimum TTL for fast propagation
      proxied: false, // DNS-only (gray cloud) per user decision
      comment: `Shikigami VPS for ${subdomain}`,
    });

    return ok({ recordId: record.id });
  } catch (e) {
    return err(
      'DNS_CREATE_FAILED',
      `Failed to create DNS record: ${(e as Error).message}`,
    );
  }
}

/**
 * Reset the cached Cloudflare client (for testing).
 */
export function resetDnsClient(): void {
  client = null;
}
