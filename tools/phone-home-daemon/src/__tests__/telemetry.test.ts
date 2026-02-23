import { execSync } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { collectMetrics, getServiceStatus } from '../telemetry.js';

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

const mockExecSync = vi.mocked(execSync);

describe('collectMetrics', () => {
  it('returns a valid SystemMetrics shape', () => {
    // df mock for disk usage -- collectMetrics calls execSync for disk
    mockExecSync.mockReturnValue('   Size     Used\n   40G      10G\n');

    const metrics = collectMetrics();

    expect(typeof metrics.cpuPercent).toBe('number');
    expect(metrics.cpuPercent).toBeGreaterThanOrEqual(0);
    expect(metrics.cpuPercent).toBeLessThanOrEqual(100);

    expect(typeof metrics.memoryUsedMb).toBe('number');
    expect(metrics.memoryUsedMb).toBeGreaterThanOrEqual(0);

    expect(typeof metrics.memoryTotalMb).toBe('number');
    expect(metrics.memoryTotalMb).toBeGreaterThan(0);

    expect(typeof metrics.diskUsedGb).toBe('number');
    expect(metrics.diskUsedGb).toBeGreaterThanOrEqual(0);

    expect(typeof metrics.diskTotalGb).toBe('number');
    expect(metrics.diskTotalGb).toBeGreaterThanOrEqual(0);

    expect(typeof metrics.uptimeSeconds).toBe('number');
    expect(metrics.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('returns zero disk metrics when df command fails', () => {
    mockExecSync.mockImplementation(() => {
      throw new Error('df: command not found');
    });

    const metrics = collectMetrics();

    expect(metrics.diskUsedGb).toBe(0);
    expect(metrics.diskTotalGb).toBe(0);
    // Other metrics should still be valid from os module
    expect(metrics.memoryTotalMb).toBeGreaterThan(0);
  });
});

describe('getServiceStatus', () => {
  it('returns "running" when systemctl reports active', async () => {
    mockExecSync.mockReturnValue('active\n');
    const status = await getServiceStatus('openclaw');
    expect(status).toBe('running');
  });

  it('returns "stopped" when systemctl reports inactive', async () => {
    mockExecSync.mockReturnValue('inactive\n');
    const status = await getServiceStatus('caddy');
    expect(status).toBe('stopped');
  });

  it('returns "failed" when systemctl reports failed', async () => {
    mockExecSync.mockReturnValue('failed\n');
    const status = await getServiceStatus('shikigami-webapp');
    expect(status).toBe('failed');
  });

  it('returns "unknown" for unrecognized status', async () => {
    mockExecSync.mockReturnValue('activating\n');
    const status = await getServiceStatus('something');
    expect(status).toBe('unknown');
  });

  it('returns "unknown" when systemctl is not available', async () => {
    mockExecSync.mockImplementation(() => {
      throw new Error('systemctl: command not found');
    });
    const status = await getServiceStatus('openclaw');
    expect(status).toBe('unknown');
  });
});
