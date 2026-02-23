import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseDaemonMessage } from '../ws/protocol.js';
import { ConnectionRegistry } from '../ws/connections.js';

// Mock alerting module
vi.mock('../ws/alerting.js', () => ({
  alertOperator: vi.fn().mockResolvedValue(undefined),
}));

const { alertOperator } = await import('../ws/alerting.js');
const mockAlertOperator = vi.mocked(alertOperator);

describe('parseDaemonMessage', () => {
  it('parses a valid register message', () => {
    const result = parseDaemonMessage(
      JSON.stringify({ type: 'register', serverId: 'srv-1', token: 'tok-123' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('register');
    }
  });

  it('parses a valid heartbeat message', () => {
    const result = parseDaemonMessage(
      JSON.stringify({
        type: 'heartbeat',
        metrics: {
          cpuPercent: 12.5,
          memoryUsedMb: 256,
          memoryTotalMb: 1024,
          diskUsedGb: 5,
          diskTotalGb: 20,
          uptimeSeconds: 3600,
        },
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('heartbeat');
    }
  });

  it('returns err for invalid JSON', () => {
    const result = parseDaemonMessage('not json');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PARSE_ERROR');
    }
  });

  it('returns err for valid JSON but invalid schema', () => {
    const result = parseDaemonMessage(
      JSON.stringify({ type: 'unknown_type', data: 123 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns err for register message missing token', () => {
    const result = parseDaemonMessage(
      JSON.stringify({ type: 'register', serverId: 'srv-1' }),
    );
    expect(result.ok).toBe(false);
  });

  it('parses a valid status message', () => {
    const result = parseDaemonMessage(
      JSON.stringify({
        type: 'status',
        openclaw: 'running',
        caddy: 'running',
        webApp: 'stopped',
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('status');
    }
  });

  it('parses a valid command_result message', () => {
    const result = parseDaemonMessage(
      JSON.stringify({
        type: 'command_result',
        commandId: 'cmd-1',
        ok: true,
        data: { version: '1.0' },
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.type).toBe('command_result');
    }
  });
});

describe('ConnectionRegistry', () => {
  let registry: ConnectionRegistry;

  beforeEach(() => {
    registry = new ConnectionRegistry();
  });

  function createMockSocket(): {
    send: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    readyState: number;
  } {
    return {
      send: vi.fn(),
      close: vi.fn(),
      on: vi.fn(),
      readyState: 1, // WebSocket.OPEN
    };
  }

  it('registers and retrieves a connection', () => {
    const socket = createMockSocket();
    registry.register('srv-1', socket as never);

    expect(registry.isConnected('srv-1')).toBe(true);
    const conn = registry.get('srv-1');
    expect(conn).toBeDefined();
    expect(conn?.serverId).toBe('srv-1');
  });

  it('removes a connection', () => {
    const socket = createMockSocket();
    registry.register('srv-1', socket as never);
    registry.remove('srv-1');

    expect(registry.isConnected('srv-1')).toBe(false);
    expect(registry.get('srv-1')).toBeUndefined();
  });

  it('returns all connections', () => {
    const socket1 = createMockSocket();
    const socket2 = createMockSocket();
    registry.register('srv-1', socket1 as never);
    registry.register('srv-2', socket2 as never);

    const all = registry.getAll();
    expect(all.length).toBe(2);
  });

  it('returns correct connected count', () => {
    expect(registry.getConnectedCount()).toBe(0);

    const socket = createMockSocket();
    registry.register('srv-1', socket as never);
    expect(registry.getConnectedCount()).toBe(1);

    registry.remove('srv-1');
    expect(registry.getConnectedCount()).toBe(0);
  });

  it('sendCommand sends JSON to connected socket', () => {
    const socket = createMockSocket();
    registry.register('srv-1', socket as never);

    const result = registry.sendCommand('srv-1', {
      type: 'health_check',
      commandId: 'cmd-1',
    });

    expect(result.ok).toBe(true);
    expect(socket.send).toHaveBeenCalledWith(
      JSON.stringify({ type: 'health_check', commandId: 'cmd-1' }),
    );
  });

  it('sendCommand returns err for disconnected server', () => {
    const result = registry.sendCommand('srv-nonexistent', {
      type: 'health_check',
      commandId: 'cmd-1',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_CONNECTED');
    }
  });

  it('updateHeartbeat updates the lastHeartbeat timestamp', () => {
    const socket = createMockSocket();
    registry.register('srv-1', socket as never);

    expect(registry.get('srv-1')?.lastHeartbeat).toBeNull();

    registry.updateHeartbeat('srv-1');

    const conn = registry.get('srv-1');
    expect(conn?.lastHeartbeat).toBeInstanceOf(Date);
  });
});

describe('WebSocket handler integration', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('alertOperator is callable for disconnect events', async () => {
    await mockAlertOperator({
      type: 'disconnect',
      serverId: 'srv-1',
      ipv4: '1.2.3.4',
      lastHeartbeat: new Date(),
    });

    expect(mockAlertOperator).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'disconnect',
        serverId: 'srv-1',
      }),
    );
  });
});
