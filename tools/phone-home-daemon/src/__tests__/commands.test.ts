import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import pino from 'pino';
import { CommandHandler } from '../commands.js';

vi.mock('node:fs', () => ({
  chmodSync: vi.fn(),
  existsSync: vi.fn(),
  mkdirSync: vi.fn(),
  writeFileSync: vi.fn(),
  readFileSync: vi.fn(),
}));

vi.mock('node:child_process', () => ({
  execSync: vi.fn(),
}));

const mockChmodSync = vi.mocked(chmodSync);
const mockWriteFileSync = vi.mocked(writeFileSync);
const mockMkdirSync = vi.mocked(mkdirSync);
const mockExecSync = vi.mocked(execSync);

const logger = pino({ level: 'silent' });

describe('CommandHandler', () => {
  let handler: CommandHandler;

  beforeEach(() => {
    vi.resetAllMocks();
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

    it('writes openclaw.json when openclawConfig is provided', async () => {
      const openclawConfig = {
        gateway: { mode: 'local', port: 18789 },
        agents: { defaults: { workspace: '/home/shikigami/workspace' } },
      };

      const result = await handler.handleConfigure('cmd-010', {
        openclawConfig,
      });

      expect(result.ok).toBe(true);
      expect(mockMkdirSync).toHaveBeenCalledWith(
        '/home/shikigami/.openclaw',
        { recursive: true },
      );
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/home/shikigami/.openclaw/openclaw.json',
        JSON.stringify(openclawConfig, null, 2),
        'utf-8',
      );
    });

    it('writes SOUL.md when soulMd is provided', async () => {
      const soulMd = '# Aether\nYou are Aether, a Shikigami spirit.';

      const result = await handler.handleConfigure('cmd-011', {
        soulMd,
      });

      expect(result.ok).toBe(true);
      expect(mockMkdirSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace',
        { recursive: true },
      );
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace/SOUL.md',
        soulMd,
        'utf-8',
      );
    });

    it('writes openclaw.env with correct format and permissions when llmKeys provided', async () => {
      const llmKeys = {
        ANTHROPIC_API_KEY: 'sk-ant-test123',
        OPENAI_API_KEY: 'sk-test456',
      };

      const result = await handler.handleConfigure('cmd-012', {
        llmKeys,
      });

      expect(result.ok).toBe(true);
      expect(mockMkdirSync).toHaveBeenCalledWith('/etc/shikigami', {
        recursive: true,
      });
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/etc/shikigami/openclaw.env',
        'ANTHROPIC_API_KEY=sk-ant-test123\nOPENAI_API_KEY=sk-test456\n',
        { mode: 0o600 },
      );
      expect(mockChmodSync).toHaveBeenCalledWith(
        '/etc/shikigami/openclaw.env',
        0o600,
      );
    });

    it('writes all files and restarts OpenClaw when all fields provided', async () => {
      const openclawConfig = { gateway: { mode: 'local' } };
      const soulMd = '# TestAgent\nSoul content.';
      const llmKeys = { ANTHROPIC_API_KEY: 'sk-ant-xyz' };

      const result = await handler.handleConfigure('cmd-013', {
        domain: 'test.shikigami.dev',
        openclawConfig,
        soulMd,
        llmKeys,
      });

      expect(result.ok).toBe(true);

      // Domain file
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/etc/shikigami/domain',
        'test.shikigami.dev',
        'utf-8',
      );

      // openclaw.json
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/home/shikigami/.openclaw/openclaw.json',
        JSON.stringify(openclawConfig, null, 2),
        'utf-8',
      );

      // SOUL.md
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace/SOUL.md',
        soulMd,
        'utf-8',
      );

      // openclaw.env
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/etc/shikigami/openclaw.env',
        'ANTHROPIC_API_KEY=sk-ant-xyz\n',
        { mode: 0o600 },
      );

      // OpenClaw restart
      expect(mockExecSync).toHaveBeenCalledWith('systemctl restart openclaw');
    });

    it('does not restart OpenClaw when only domain is configured', async () => {
      const result = await handler.handleConfigure('cmd-014', {
        domain: 'test.shikigami.dev',
      });

      expect(result.ok).toBe(true);
      expect(mockExecSync).not.toHaveBeenCalledWith(
        'systemctl restart openclaw',
      );
    });

    it('succeeds even if OpenClaw restart fails', async () => {
      mockExecSync.mockImplementation((cmd: unknown) => {
        const command = String(cmd);
        if (command.includes('systemctl restart openclaw')) {
          throw new Error('Service not found');
        }
        return '';
      });

      const result = await handler.handleConfigure('cmd-015', {
        openclawConfig: { gateway: { mode: 'local' } },
      });

      expect(result.ok).toBe(true);
    });

    it('writes BOOTSTRAP.md to workspace when bootstrapMd provided', async () => {
      const bootstrapMd = '# First Conversation\nYou are Aether.';

      const result = await handler.handleConfigure('cmd-016', {
        bootstrapMd,
      });

      expect(result.ok).toBe(true);
      expect(mockMkdirSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace',
        { recursive: true },
      );
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace/BOOTSTRAP.md',
        bootstrapMd,
        'utf-8',
      );
      expect(mockExecSync).toHaveBeenCalledWith('systemctl restart openclaw');
    });

    it('writes USER.md to workspace when userMd provided', async () => {
      const userMd = '# My Human\n\n## Basics\n- Name:\n- Profession:';

      const result = await handler.handleConfigure('cmd-017', {
        userMd,
      });

      expect(result.ok).toBe(true);
      expect(mockMkdirSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace',
        { recursive: true },
      );
      expect(mockWriteFileSync).toHaveBeenCalledWith(
        '/home/shikigami/workspace/USER.md',
        userMd,
        'utf-8',
      );
      expect(mockExecSync).toHaveBeenCalledWith('systemctl restart openclaw');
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
