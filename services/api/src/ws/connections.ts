import { type CentralMessage, type Result, err, ok } from '@shikigami/types';
import { serializeCentralMessage } from './protocol.js';

/**
 * Minimal WebSocket interface for the connection registry.
 * Compatible with both ws (Node.js) and @fastify/websocket.
 */
export interface DaemonSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: string, listener: (...args: unknown[]) => void): void;
}

/**
 * Metadata about a connected VPS daemon.
 */
export interface ConnectionInfo {
  socket: DaemonSocket;
  serverId: string;
  connectedAt: Date;
  lastHeartbeat: Date | null;
}

/**
 * In-memory registry of connected VPS daemons.
 * Maps serverId to WebSocket connection + metadata.
 */
export class ConnectionRegistry {
  private connections = new Map<string, ConnectionInfo>();

  /**
   * Register a new daemon connection.
   */
  register(serverId: string, socket: DaemonSocket): void {
    this.connections.set(serverId, {
      socket,
      serverId,
      connectedAt: new Date(),
      lastHeartbeat: null,
    });
  }

  /**
   * Remove a daemon connection by serverId.
   */
  remove(serverId: string): void {
    this.connections.delete(serverId);
  }

  /**
   * Get connection info for a specific serverId.
   */
  get(serverId: string): ConnectionInfo | undefined {
    return this.connections.get(serverId);
  }

  /**
   * Get all active connections.
   */
  getAll(): ConnectionInfo[] {
    return Array.from(this.connections.values());
  }

  /**
   * Check if a specific server is connected.
   */
  isConnected(serverId: string): boolean {
    return this.connections.has(serverId);
  }

  /**
   * Send a command to a specific connected daemon.
   * Returns err if the server is not connected.
   */
  sendCommand(serverId: string, msg: CentralMessage): Result<void> {
    const conn = this.connections.get(serverId);
    if (!conn) {
      return err(
        'NOT_CONNECTED',
        `Server ${serverId} is not connected`,
      );
    }

    conn.socket.send(serializeCentralMessage(msg));
    return ok(undefined);
  }

  /**
   * Get the number of currently connected daemons.
   */
  getConnectedCount(): number {
    return this.connections.size;
  }

  /**
   * Update the lastHeartbeat timestamp for a connected daemon.
   */
  updateHeartbeat(serverId: string): void {
    const conn = this.connections.get(serverId);
    if (conn) {
      conn.lastHeartbeat = new Date();
    }
  }
}

/**
 * Singleton connection registry instance.
 */
export const connectionRegistry = new ConnectionRegistry();
