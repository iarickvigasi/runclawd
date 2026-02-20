import { err, ok } from '@shikigami/types';
import type { Result } from '@shikigami/types';
import type { GatewayConfig, GatewayHealth, VpsHealth } from './interface.js';

/**
 * Probe an OpenClaw Gateway for reachability.
 * Tries the gateway URL with a short timeout.
 * Returns GatewayHealth with reachable flag -- never throws.
 */
export async function checkGatewayHealth(
  config: GatewayConfig,
  timeoutMs: number,
): Promise<Result<GatewayHealth>> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    // Try /health first, fallback to chat completions probe
    let response: Response;

    try {
      response = await fetch(`${config.gatewayUrl}/health`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${config.authToken}`,
        },
        signal: controller.signal,
      });

      if (response.ok) {
        clearTimeout(timeout);
        const body = (await response.json()) as Record<string, unknown>;
        return ok({
          reachable: true,
          gatewayVersion: body.version as string | undefined,
          uptime: body.uptime as number | undefined,
        });
      }
    } catch {
      // /health not available, fall through
    }

    // Fallback: minimal chat completions probe
    response = await fetch(`${config.gatewayUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.authToken}`,
      },
      body: JSON.stringify({
        model: 'openclaw',
        messages: [{ role: 'user', content: '/status' }],
        stream: false,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    // 401 still means reachable (auth issue, not connectivity)
    if (response.ok || response.status === 401) {
      return ok({ reachable: true });
    }

    return ok({ reachable: false });
  } catch {
    return ok({ reachable: false });
  }
}

/**
 * Check basic reachability of a VPS by its IPv4 address.
 * Performs a lightweight TCP probe (HTTP fetch with short timeout).
 * This is NOT an SSH connection -- just a reachability test.
 */
export async function checkVpsHealth(
  ipv4: string,
  timeoutMs: number,
): Promise<Result<VpsHealth>> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    // Attempt a lightweight HTTP probe to the VPS IP
    // We don't expect a valid response -- just check if the connection succeeds
    await fetch(`http://${ipv4}`, {
      method: 'HEAD',
      signal: controller.signal,
    });

    clearTimeout(timeout);

    return ok({
      status: 'running',
      ipv4,
      reachable: true,
    });
  } catch (e) {
    // If we got a response error (connection refused, bad status), the VPS is reachable
    // Only if we get a network timeout or DNS failure is it truly unreachable
    const error = e as Error;

    if (error.name === 'AbortError') {
      return ok({
        status: 'unknown',
        ipv4,
        reachable: false,
      });
    }

    // Connection refused or other response errors still mean the VPS is reachable at network level
    if (
      error.message.includes('ECONNREFUSED') ||
      error.message.includes('Connection refused')
    ) {
      return ok({
        status: 'running',
        ipv4,
        reachable: true,
      });
    }

    return ok({
      status: 'unknown',
      ipv4,
      reachable: false,
    });
  }
}

/**
 * Run VPS and Gateway health checks in parallel.
 * Returns combined status for both layers.
 */
export async function checkCombinedHealth(
  config: GatewayConfig,
  ipv4: string,
  timeoutMs: number,
): Promise<Result<{ vps: VpsHealth; gateway: GatewayHealth }>> {
  try {
    const [vpsResult, gatewayResult] = await Promise.all([
      checkVpsHealth(ipv4, timeoutMs),
      checkGatewayHealth(config, timeoutMs),
    ]);

    if (!vpsResult.ok) {
      return err(
        'VPS_HEALTH_CHECK_FAILED',
        vpsResult.error.message,
      );
    }

    if (!gatewayResult.ok) {
      return err(
        'GATEWAY_HEALTH_CHECK_FAILED',
        gatewayResult.error.message,
      );
    }

    return ok({
      vps: vpsResult.data,
      gateway: gatewayResult.data,
    });
  } catch (e) {
    return err(
      'COMBINED_HEALTH_CHECK_FAILED',
      (e as Error).message,
    );
  }
}
