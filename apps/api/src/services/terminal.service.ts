import { Client, type ClientChannel } from 'ssh2';
import WebSocket from 'ws';
import type { FastifyBaseLogger } from 'fastify';

import { constants } from '@clawdbot/config';
import { decryptPrivateKey } from '../lib/ssh-keys.js';

interface TerminalConnection {
  instanceId: string;
  userId: string;
  clientWs: WebSocket;
  sshClient: Client;
  sshStream: ClientChannel | null;
  lastActivity: number;
}

export class TerminalService {
  private connections: Map<string, TerminalConnection> = new Map();
  private idleCheckInterval: NodeJS.Timeout | null = null;
  private logger: FastifyBaseLogger;
  private sshEncryptionKey: string;

  constructor(logger: FastifyBaseLogger, sshEncryptionKey: string) {
    this.logger = logger.child({ service: 'terminal' });
    this.sshEncryptionKey = sshEncryptionKey;

    // Start idle connection cleanup
    this.idleCheckInterval = setInterval(() => {
      this.cleanupIdleConnections();
    }, 60 * 1000); // Check every minute
  }

  async createConnection(
    instanceId: string,
    userId: string,
    serverIp: string,
    encryptedPrivateKey: string,
    clientWs: WebSocket
  ): Promise<void> {
    const connectionId = `${instanceId}:${userId}`;
    const connectionLogger = this.logger.child({ connectionId, instanceId, userId });

    // Close existing connection if any
    this.closeConnection(connectionId);

    // Decrypt the per-instance private key
    let privateKey: string;
    try {
      privateKey = decryptPrivateKey(encryptedPrivateKey, this.sshEncryptionKey);
    } catch (err) {
      connectionLogger.error(
        { err },
        'Failed to decrypt SSH private key — encryption key may have changed'
      );
      throw new Error('Failed to decrypt SSH key. The instance may need to be re-provisioned.');
    }

    if (!privateKey.includes('-----BEGIN')) {
      connectionLogger.error('Decrypted SSH key is not valid PEM — encryption key mismatch');
      this.connections.delete(connectionId);
      throw new Error(
        'Decrypted SSH key is invalid. The instance may need to be re-provisioned with the current encryption key.'
      );
    }

    const sshClient = new Client();

    const connection: TerminalConnection = {
      instanceId,
      userId,
      clientWs,
      sshClient,
      sshStream: null,
      lastActivity: Date.now(),
    };

    this.connections.set(connectionId, connection);

    sshClient.on('ready', () => {
      connectionLogger.info('SSH connection established to server');

      const tmuxCmd =
        'test -x /root/.terminal-init.sh && exec /root/.terminal-init.sh || exec tmux new-session -A -s clawdbot';
      const pty = { term: 'xterm-256color', cols: 80, rows: 24, width: 0, height: 0 };

      sshClient.exec(tmuxCmd, { pty }, (err, stream) => {
        if (err) {
          connectionLogger.error({ err }, 'Failed to open tmux session');
          clientWs.send(JSON.stringify({ type: 'error', message: 'Failed to open shell' }));
          clientWs.close();
          this.connections.delete(connectionId);
          return;
        }

        connection.sshStream = stream;
        clientWs.send(JSON.stringify({ type: 'connected' }));

        // SSH stream → WebSocket (binary terminal data)
        stream.on('data', (data: Buffer) => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(data);
            connection.lastActivity = Date.now();
          }
        });

        stream.on('close', () => {
          connectionLogger.info('SSH stream closed');
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'disconnected' }));
            clientWs.close();
          }
          sshClient.end();
          this.connections.delete(connectionId);
        });

        stream.stderr.on('data', (data: Buffer) => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(data);
          }
        });
      });
    });

    sshClient.on('error', (err) => {
      connectionLogger.error({ err }, 'SSH connection error');
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', message: 'Connection to server lost' }));
        clientWs.close();
      }
      this.connections.delete(connectionId);
    });

    sshClient.on('close', () => {
      connectionLogger.info('SSH connection closed');
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'disconnected' }));
        clientWs.close();
      }
      this.connections.delete(connectionId);
    });

    // Handle client WebSocket messages
    clientWs.on('message', (data) => {
      const msg = data.toString();

      // Check for JSON control messages (resize)
      try {
        const parsed = JSON.parse(msg);
        if (parsed.type === 'resize' && connection.sshStream) {
          connection.sshStream.setWindow(parsed.rows, parsed.cols, 0, 0);
          connection.lastActivity = Date.now();
          return;
        }
      } catch {
        // Not JSON — treat as terminal input
      }

      if (connection.sshStream) {
        connection.sshStream.write(data);
        connection.lastActivity = Date.now();
      }
    });

    clientWs.on('close', () => {
      connectionLogger.info('Terminal client connection closed');
      if (connection.sshStream) {
        connection.sshStream.close();
      }
      sshClient.end();
      this.connections.delete(connectionId);
    });

    clientWs.on('error', (error) => {
      connectionLogger.error({ err: error }, 'Terminal client WebSocket error');
      if (connection.sshStream) {
        connection.sshStream.close();
      }
      sshClient.end();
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

    // Connect to the VM via SSH
    sshClient.connect({
      host: serverIp,
      port: 22,
      username: 'root',
      privateKey,
      readyTimeout: 10000,
    });
  }

  closeConnection(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      if (connection.clientWs.readyState === WebSocket.OPEN) {
        connection.clientWs.close();
      }
      if (connection.sshStream) {
        connection.sshStream.close();
      }
      connection.sshClient.end();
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
