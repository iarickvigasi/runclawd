import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import pino from 'pino';
import { CommandHandler } from '../commands.js';

vi.mock('node:fs', () => ({
  mkdirSync: vi.fn(),
  writeFileSync: vi.fn(),
  readFileSync: vi.fn(),
}));

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

const mockWriteFileSync = vi.mocked(writeFileSync);
const mockMkdirSync = vi.mocked(mkdirSync);
const mockExecSync = vi.mocked(execSync);

const logger = pino({ level: 'silent' });

describe('CommandHandler', () => {
  let handler: CommandHandler;

  beforeEach(() => {
    vi.clearAllMocks();
    handler = new CommandHandler(logger);
  });

  describe('handleHealthCheck', () => {
    it('returns metrics and service status', async () => {
      // Mock systemctl for service status
      mockExecSync.mockImplementation((cmd: unknown) => {
        const command = String(cmd);
        if (command.includes('systemctl')) return 'active\n';
        if (command.includes('df'))
          return '   Size     Used\n   40G      10G\n';
        return '';
      });

      const result = await handler.handleHealthCheck('cmd-001');

      expect(result.ok).toBe(true);
      expect(result.data).toHaveProperty('metrics');
      expect(result.data).toHaveProperty('status');

      const data = result.data as {
        metrics: { cpuPercent: number; memoryTotalMb: number };
        status: { openclaw: string; caddy: string; webApp: string };
      };
      expect(typeof data.metrics.cpuPercent).toBe('number');
      expect(typeof data.metrics.memoryTotalMb).toBe('number');
    });
  });

  describe('handleConfigure', () => {
    it('writes domain to /etc/shikigami/domain', async () => {
      const result = await handler.handleConfigure('cmd-002', {
        domain: 'test.shikigami.dev',
      });

      expect(result.ok).toBe(true);
      expect(mockMkdirSync).toHaveBeenCalledWith('/etc/shikigami', {
        recursive: true,
      });
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/etc/shikigami/domain',
        'test.shikigami.dev',
        'utf-8',
      );
    });

    it('returns ok when config has no domain', async () => {
      const result = await handler.handleConfigure('cmd-003', {
        someOtherKey: 'value',
      });

      expect(result.ok).toBe(true);
      expect(mockWriteFileSync).not.toHaveBeenCalled();
    });

    it('returns error when filesystem write fails', async () => {
      mockMkdirSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });

      const result = await handler.handleConfigure('cmd-004', {
        domain: 'test.shikigami.dev',
      });

      expect(result.ok).toBe(false);
      expect(result.error).toContain('Permission denied');
    });
  });

  describe('handleShutdown', () => {
    it('calls process.exit', async () => {
      const mockExit = vi
        .spyOn(process, 'exit')
        .mockImplementation(() => undefined as never);

      await handler.handleShutdown('cmd-005', 'maintenance');

      expect(mockExit).toHaveBeenCalledWith(0);
      mockExit.mockRestore();
    });
  });

  describe('handleUpdate', () => {
    it('returns ok for v1 (logging only)', async () => {
      const result = await handler.handleUpdate('cmd-006', [
        'openclaw@2.0.0',
      ]);

      expect(result.ok).toBe(true);
    });
  });
});
