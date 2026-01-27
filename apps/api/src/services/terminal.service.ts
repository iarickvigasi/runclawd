import WebSocket from 'ws';
import type { FastifyBaseLogger } from 'fastify';

import { constants } from '@clawdbot/config';

interface TerminalConnection {
  instanceId: string;
  userId: string;
  clientWs: WebSocket;
  serverWs: WebSocket;
  lastActivity: number;
}

export class TerminalService {
  private connections: Map<string, TerminalConnection> = new Map();
  private idleCheckInterval: NodeJS.Timeout | null = null;
  private logger: FastifyBaseLogger;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger.child({ service: 'terminal' });

    // Start idle connection cleanup
    this.idleCheckInterval = setInterval(() => {
      this.cleanupIdleConnections();
    }, 60 * 1000); // Check every minute
  }

  async createConnection(
    instanceId: string,
    userId: string,
    tailscaleIp: string,
    clientWs: WebSocket
  ): Promise<void> {
    const connectionId = `${instanceId}:${userId}`;
    const connectionLogger = this.logger.child({ connectionId, instanceId, userId });

    // Close existing connection if any
    this.closeConnection(connectionId);

    // Connect to ttyd on the VM via Tailscale
    const ttydUrl = `ws://${tailscaleIp}:${constants.terminal.port}/ws`;

    const serverWs = new WebSocket(ttydUrl);

    const connection: TerminalConnection = {
      instanceId,
      userId,
      clientWs,
      serverWs,
      lastActivity: Date.now(),
    };

    this.connections.set(connectionId, connection);

    // Set up bidirectional message relay
    serverWs.on('open', () => {
      connectionLogger.info('Terminal connection established to server');
      clientWs.send(JSON.stringify({ type: 'connected' }));
    });

    serverWs.on('message', (data) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data);
        connection.lastActivity = Date.now();
      }
    });

    serverWs.on('close', () => {
      connectionLogger.info('Terminal server connection closed');
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'disconnected' }));
        clientWs.close();
      }
      this.connections.delete(connectionId);
    });

    serverWs.on('error', (error) => {
      connectionLogger.error({ err: error }, 'Terminal server WebSocket error');
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', message: 'Connection to server lost' }));
        clientWs.close();
      }
      this.connections.delete(connectionId);
    });

    // Handle client messages
    clientWs.on('message', (data) => {
      if (serverWs.readyState === WebSocket.OPEN) {
        serverWs.send(data);
        connection.lastActivity = Date.now();
      }
    });

    clientWs.on('close', () => {
      connectionLogger.info('Terminal client connection closed');
      if (serverWs.readyState === WebSocket.OPEN) {
        serverWs.close();
      }
      this.connections.delete(connectionId);
    });

    clientWs.on('error', (error) => {
      connectionLogger.error({ err: error }, 'Terminal client WebSocket error');
      if (serverWs.readyState === WebSocket.OPEN) {
        serverWs.close();
      }
      this.connections.delete(connectionId);
    });

    // Set up heartbeat
    const heartbeat = setInterval(() => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.ping();
      } else {
        clearInterval(heartbeat);
      }
    }, constants.terminal.heartbeatIntervalMs);
  }

  closeConnection(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      if (connection.clientWs.readyState === WebSocket.OPEN) {
        connection.clientWs.close();
      }
      if (connection.serverWs.readyState === WebSocket.OPEN) {
        connection.serverWs.close();
      }
      this.connections.delete(connectionId);
    }
  }

  closeAllConnectionsForInstance(instanceId: string): void {
    for (const [connectionId, connection] of this.connections) {
      if (connection.instanceId === instanceId) {
        this.closeConnection(connectionId);
      }
    }
  }

  private cleanupIdleConnections(): void {
    const now = Date.now();
    for (const [connectionId, connection] of this.connections) {
      if (now - connection.lastActivity > constants.terminal.idleTimeoutMs) {
        this.logger.info({ connectionId }, 'Closing idle terminal connection');
        if (connection.clientWs.readyState === WebSocket.OPEN) {
          connection.clientWs.send(
            JSON.stringify({ type: 'idle_timeout', message: 'Connection closed due to inactivity' })
          );
        }
        this.closeConnection(connectionId);
      }
    }
  }

  getActiveConnections(): number {
    return this.connections.size;
  }

  isConnected(instanceId: string, userId: string): boolean {
    return this.connections.has(`${instanceId}:${userId}`);
  }

  shutdown(): void {
    if (this.idleCheckInterval) {
      clearInterval(this.idleCheckInterval);
    }
    for (const connectionId of this.connections.keys()) {
      this.closeConnection(connectionId);
    }
    this.logger.info('Terminal service shutdown complete');
  }
}
