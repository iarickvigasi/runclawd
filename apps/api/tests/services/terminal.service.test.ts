import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { TerminalService } from '../../src/services/terminal.service.js';

// Mock ssh2
vi.mock('ssh2', () => {
  const MockClient = vi.fn().mockImplementation(() => ({
    on: vi.fn(),
    connect: vi.fn(),
    end: vi.fn(),
    shell: vi.fn(),
  }));
  return { Client: MockClient };
});

// Mock ssh-keys
vi.mock('../../src/lib/ssh-keys.js', () => ({
  decryptPrivateKey: vi
    .fn()
    .mockReturnValue(
      '-----BEGIN OPENSSH PRIVATE KEY-----\ntest\n-----END OPENSSH PRIVATE KEY-----'
    ),
}));

// Mock ws module
vi.mock('ws', () => {
  const OPEN = 1;
  const CLOSED = 3;
  const MockWebSocket = vi.fn().mockImplementation(() => ({
    readyState: OPEN,
    on: vi.fn(),
    send: vi.fn(),
    close: vi.fn(),
    ping: vi.fn(),
  }));
  (MockWebSocket as any).OPEN = OPEN;
  (MockWebSocket as any).CLOSED = CLOSED;
  return { default: MockWebSocket, WebSocket: MockWebSocket, OPEN, CLOSED };
});

function createMockLogger() {
  return {
    child: vi.fn().mockReturnThis(),
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    fatal: vi.fn(),
    trace: vi.fn(),
    silent: vi.fn(),
    level: 'info',
  } as any;
}

function createMockWs(readyState = 1) {
  return {
    readyState,
    on: vi.fn(),
    send: vi.fn(),
    close: vi.fn(),
    ping: vi.fn(),
  } as any;
}

describe('TerminalService', () => {
  let service: TerminalService;
  let logger: any;

  beforeEach(() => {
    vi.useFakeTimers();
    logger = createMockLogger();
    service = new TerminalService(logger, 'a'.repeat(64));
  });

  afterEach(() => {
    service.shutdown();
    vi.useRealTimers();
  });

  describe('createConnection', () => {
    it('creates a connection and stores it', async () => {
      const clientWs = createMockWs();

      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs);

      expect(service.getActiveConnections()).toBe(1);
      expect(service.isConnected('inst_1', 'user_1')).toBe(true);
    });

    it('closes existing connection before creating new one', async () => {
      const clientWs1 = createMockWs();
      const clientWs2 = createMockWs();

      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs1);
      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs2);

      expect(clientWs1.close).toHaveBeenCalled();
      expect(service.getActiveConnections()).toBe(1);
    });

    it('sets up client WebSocket handlers', async () => {
      const clientWs = createMockWs();

      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs);

      // clientWs should have message, close, error handlers
      expect(clientWs.on).toHaveBeenCalledWith('message', expect.any(Function));
      expect(clientWs.on).toHaveBeenCalledWith('close', expect.any(Function));
      expect(clientWs.on).toHaveBeenCalledWith('error', expect.any(Function));
    });
  });

  describe('closeConnection', () => {
    it('closes client WebSocket and SSH client', async () => {
      const clientWs = createMockWs();

      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs);
      service.closeConnection('inst_1:user_1');

      expect(clientWs.close).toHaveBeenCalled();
      expect(service.getActiveConnections()).toBe(0);
    });

    it('does nothing for non-existent connection', () => {
      expect(() => service.closeConnection('nonexistent')).not.toThrow();
    });
  });

  describe('closeAllConnectionsForInstance', () => {
    it('closes all connections for a specific instance', async () => {
      const clientWs1 = createMockWs();
      const clientWs2 = createMockWs();
      const clientWs3 = createMockWs();

      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs1);
      await service.createConnection('inst_1', 'user_2', '1.2.3.4', 'encrypted-key', clientWs2);
      await service.createConnection('inst_2', 'user_1', '5.6.7.8', 'encrypted-key', clientWs3);

      service.closeAllConnectionsForInstance('inst_1');

      expect(clientWs1.close).toHaveBeenCalled();
      expect(clientWs2.close).toHaveBeenCalled();
      expect(service.isConnected('inst_1', 'user_1')).toBe(false);
      expect(service.isConnected('inst_1', 'user_2')).toBe(false);
      // inst_2 connection should remain
      expect(service.isConnected('inst_2', 'user_1')).toBe(true);
    });
  });

  describe('getActiveConnections', () => {
    it('returns 0 when no connections', () => {
      expect(service.getActiveConnections()).toBe(0);
    });

    it('returns count of active connections', async () => {
      await service.createConnection(
        'inst_1',
        'user_1',
        '1.2.3.4',
        'encrypted-key',
        createMockWs()
      );
      await service.createConnection(
        'inst_2',
        'user_1',
        '5.6.7.8',
        'encrypted-key',
        createMockWs()
      );

      expect(service.getActiveConnections()).toBe(2);
    });
  });

  describe('isConnected', () => {
    it('returns false when not connected', () => {
      expect(service.isConnected('inst_1', 'user_1')).toBe(false);
    });

    it('returns true when connected', async () => {
      await service.createConnection(
        'inst_1',
        'user_1',
        '1.2.3.4',
        'encrypted-key',
        createMockWs()
      );
      expect(service.isConnected('inst_1', 'user_1')).toBe(true);
    });
  });

  describe('idle connection cleanup', () => {
    it('cleans up idle connections after timeout', async () => {
      const clientWs = createMockWs();
      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs);

      // Advance time past idle timeout (30 minutes + 1 minute check interval)
      vi.advanceTimersByTime(31 * 60 * 1000);

      expect(clientWs.send).toHaveBeenCalledWith(expect.stringContaining('idle_timeout'));
    });

    it('does not clean up active connections', async () => {
      const clientWs = createMockWs();
      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs);

      // Only advance 1 minute (well within timeout)
      vi.advanceTimersByTime(60 * 1000);

      expect(service.isConnected('inst_1', 'user_1')).toBe(true);
    });
  });

  describe('heartbeat', () => {
    it('sends ping at heartbeat interval', async () => {
      const clientWs = createMockWs();
      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs);

      // Advance past heartbeat interval (30 seconds)
      vi.advanceTimersByTime(30 * 1000);

      expect(clientWs.ping).toHaveBeenCalled();
    });
  });

  describe('shutdown', () => {
    it('closes all connections and clears intervals', async () => {
      const clientWs1 = createMockWs();
      const clientWs2 = createMockWs();

      await service.createConnection('inst_1', 'user_1', '1.2.3.4', 'encrypted-key', clientWs1);
      await service.createConnection('inst_2', 'user_1', '5.6.7.8', 'encrypted-key', clientWs2);

      service.shutdown();

      expect(service.getActiveConnections()).toBe(0);
      expect(logger.info).toHaveBeenCalledWith('Terminal service shutdown complete');
    });

    it('can be called multiple times safely', () => {
      service.shutdown();
      expect(() => service.shutdown()).not.toThrow();
    });
  });
});
