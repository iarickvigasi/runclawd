import { execSync } from 'node:child_process';
import os from 'node:os';
import type { ServiceStatus, SystemMetrics } from '@shikigami/types';

/**
 * Collect system metrics from the VPS using Node.js os module.
 * CPU percent is calculated from cpu idle times.
 */
export function collectMetrics(): SystemMetrics {
  const cpus = os.cpus();
  let totalIdle = 0;
  let totalTick = 0;

  for (const cpu of cpus) {
    const { user, nice, sys, idle, irq } = cpu.times;
    totalTick += user + nice + sys + idle + irq;
    totalIdle += idle;
  }

  const cpuPercent =
    cpus.length > 0
      ? Math.round(((totalTick - totalIdle) / totalTick) * 10000) / 100
      : 0;

  const memoryTotalMb = Math.round(os.totalmem() / (1024 * 1024));
  const memoryUsedMb = Math.round(
    (os.totalmem() - os.freemem()) / (1024 * 1024),
  );

  let diskUsedGb = 0;
  let diskTotalGb = 0;
  try {
    const dfOutput = execSync('df -BG / --output=size,used', {
      encoding: 'utf-8',
      timeout: 5000,
    });
    const lines = dfOutput.trim().split('\n');
    if (lines.length >= 2) {
      const parts = lines[1].trim().split(/\s+/);
      diskTotalGb = Number.parseInt(parts[0], 10) || 0;
      diskUsedGb = Number.parseInt(parts[1], 10) || 0;
    }
  } catch {
    // df command not available or failed; disk metrics stay at 0
  }

  return {
    cpuPercent,
    memoryUsedMb,
    memoryTotalMb,
    diskUsedGb,
    diskTotalGb,
    uptimeSeconds: Math.round(os.uptime()),
  };
}

/**
 * Get the status of a systemd service.
 * Returns 'unknown' if systemctl is not available.
 */
export async function getServiceStatus(
  serviceName: string,
): Promise<ServiceStatus> {
  try {
    const output = execSync(`systemctl is-active ${serviceName}`, {
      encoding: 'utf-8',
      timeout: 5000,
    }).trim();

    switch (output) {
      case 'active':
        return 'running';
      case 'inactive':
        return 'stopped';
      case 'failed':
        return 'failed';
      default:
        return 'unknown';
    }
  } catch {
    // systemctl not available or service not found
    return 'unknown';
  }
}

/**
 * Collect the status of all managed services on the VPS.
 */
export async function collectFullStatus(): Promise<{
  openclaw: ServiceStatus;
  caddy: ServiceStatus;
  webApp: ServiceStatus;
}> {
  const [openclaw, caddy, webApp] = await Promise.all([
    getServiceStatus('openclaw'),
    getServiceStatus('caddy'),
    getServiceStatus('shikigami-webapp'),
  ]);

  return { openclaw, caddy, webApp };
}
