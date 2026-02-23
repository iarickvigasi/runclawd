import { describe, expect, it } from 'vitest';
import {
  parseCentralMessage,
  parseDaemonMessage,
  serializeDaemonMessage,
} from '../protocol.js';

describe('parseDaemonMessage', () => {
  it('parses a valid register message', () => {
    const raw = JSON.stringify({
      type: 'register',
      serverId: 'srv-123',
      token: 'tok-abc',
    });
    const result = parseDaemonMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('register');
      expect(result.data).toEqual({
        type: 'register',
        serverId: 'srv-123',
        token: 'tok-abc',
      });
    }
  });

  it('parses a valid heartbeat message', () => {
    const raw = JSON.stringify({
      type: 'heartbeat',
      metrics: {
        cpuPercent: 25.5,
        memoryUsedMb: 1024,
        memoryTotalMb: 4096,
        diskUsedGb: 10,
        diskTotalGb: 40,
        uptimeSeconds: 86400,
      },
    });
    const result = parseDaemonMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('heartbeat');
    }
  });

  it('parses a valid status message', () => {
    const raw = JSON.stringify({
      type: 'status',
      openclaw: 'running',
      caddy: 'running',
      webApp: 'stopped',
    });
    const result = parseDaemonMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('status');
    }
  });

  it('parses a valid command_result message', () => {
    const raw = JSON.stringify({
      type: 'command_result',
      commandId: 'cmd-456',
      ok: true,
      data: { status: 'healthy' },
    });
    const result = parseDaemonMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('command_result');
    }
  });

  it('returns error for invalid JSON', () => {
    const result = parseDaemonMessage('not valid json{');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns error for missing required fields', () => {
    const raw = JSON.stringify({ type: 'register' });
    const result = parseDaemonMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns error for unknown type', () => {
    const raw = JSON.stringify({ type: 'unknown_type', data: {} });
    const result = parseDaemonMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('parseCentralMessage', () => {
  it('parses a valid configure message', () => {
    const raw = JSON.stringify({
      type: 'configure',
      commandId: 'cmd-001',
      config: { domain: 'test.shikigami.dev' },
    });
    const result = parseCentralMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('configure');
      expect(result.data.commandId).toBe('cmd-001');
    }
  });

  it('parses a valid update message', () => {
    const raw = JSON.stringify({
      type: 'update',
      commandId: 'cmd-002',
      packages: ['openclaw@2.0.0', 'caddy@2.8.0'],
    });
    const result = parseCentralMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('update');
    }
  });

  it('parses a valid health_check message', () => {
    const raw = JSON.stringify({
      type: 'health_check',
      commandId: 'cmd-003',
    });
    const result = parseCentralMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('health_check');
    }
  });

  it('parses a valid shutdown message', () => {
    const raw = JSON.stringify({
      type: 'shutdown',
      commandId: 'cmd-004',
      reason: 'maintenance',
    });
    const result = parseCentralMessage(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('shutdown');
    }
  });

  it('returns error for invalid JSON', () => {
    const result = parseCentralMessage('}{bad');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns error for missing fields', () => {
    const raw = JSON.stringify({ type: 'configure' });
    const result = parseCentralMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns error for unknown type', () => {
    const raw = JSON.stringify({ type: 'reboot', commandId: 'cmd-999' });
    const result = parseCentralMessage(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('serializeDaemonMessage', () => {
  it('serializes a register message to JSON string', () => {
    const msg = {
      type: 'register' as const,
      serverId: 'srv-123',
      token: 'tok-abc',
    };
    const serialized = serializeDaemonMessage(msg);
    const parsed = JSON.parse(serialized);
    expect(parsed).toEqual(msg);
  });

  it('serializes a heartbeat message to JSON string', () => {
    const msg = {
      type: 'heartbeat' as const,
      metrics: {
        cpuPercent: 10,
        memoryUsedMb: 512,
        memoryTotalMb: 4096,
        diskUsedGb: 5,
        diskTotalGb: 40,
        uptimeSeconds: 3600,
      },
    };
    const serialized = serializeDaemonMessage(msg);
    const parsed = JSON.parse(serialized);
    expect(parsed).toEqual(msg);
  });
});
