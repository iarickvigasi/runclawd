import { EventEmitter } from 'node:events';
import type pino from 'pino';
import WebSocket from 'ws';
import type { CentralMessage, DaemonMessage, SystemMetrics, ServiceStatus } from '@shikigami/types';
import { parseCentralMessage, serializeDaemonMessage } from './protocol.js';

const INITIAL_DELAY_MS = 1000;
const MAX_DELAY_MS = 60000;
const PONG_TIMEOUT_MS = 10000;

/**
 * WebSocket client that maintains a persistent connection to the central API.
 * Reconnects automatically with exponential backoff and jitter.
 * Emits 'connected' and 'disconnected' events.
 */
export class DaemonConnection extends EventEmitter {
  private url: string;
  private token: string;
  private serverId: string;
  private heartbeatIntervalMs: number;
  private logger: pino.Logger;

  private ws: WebSocket | null = null;
  private retryCount = 0;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private pongTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private commandHandler: ((msg: CentralMessage) => void) | null = null;
  private closed = false;

  constructor(
    url: string,
    token: string,
    serverId: string,
    heartbeatIntervalMs: number,
    logger: pino.Logger,
  ) {
    super();
    this.url = url;
    this.token = token;
    this.serverId = serverId;
    this.heartbeatIntervalMs = heartbeatIntervalMs;
    this.logger = logger.child({ component: 'connection' });
  }

  /**
   * Initiate the WebSocket connection.
   * On disconnect, reconnects automatically with exponential backoff.
   */
  connect(): void {
    if (this.closed) return;

    this.logger.info({ url: this.url }, 'Connecting to central API');

    this.ws = new WebSocket(this.url, {
      headers: { Authorization: `Bearer ${this.token}` },
    });

    this.ws.on('open', () => {
      this.retryCount = 0;
      this.logger.info('Connected to central API');

      // Send register message
      this.send({
        type: 'register',
        serverId: this.serverId,
        token: this.token,
      });

      this.startHeartbeat();
      this.emit('connected');
    });

    this.ws.on('message', (raw: WebSocket.RawData) => {
      const result = parseCentralMessage(raw.toString());
      if (!result.ok) {
        this.logger.warn(
          { error: result.error },
          'Received invalid message from central',
        );
        return;
      }

      if (this.commandHandler) {
        this.commandHandler(result.data);
      }
    });

    this.ws.on('pong', () => {
      if (this.pongTimer) {
        clearTimeout(this.pongTimer);
        this.pongTimer = null;
      }
    });

    this.ws.on('close', (code: number, reason: Buffer) => {
      this.logger.info(
        { code, reason: reason.toString() },
        'Disconnected from central API',
      );
      this.stopHeartbeat();
      this.emit('disconnected');
      this.scheduleReconnect();
    });

    this.ws.on('error', (error: Error) => {
      this.logger.error({ error: error.message }, 'WebSocket error');
      // The 'close' event will fire after this, triggering reconnect
    });
  }

  /**
   * Register a callback for commands received from the central API.
   */
  onCommand(handler: (msg: CentralMessage) => void): void {
    this.commandHandler = handler;
  }

  /**
   * Send a telemetry heartbeat with system metrics.
   */
  sendTelemetry(metrics: SystemMetrics): void {
    this.send({ type: 'heartbeat', metrics });
  }

  /**
   * Send service status update.
   */
  sendStatus(status: {
    openclaw: ServiceStatus;
    caddy: ServiceStatus;
    webApp: ServiceStatus;
  }): void {
    this.send({ type: 'status', ...status });
  }

  /**
   * Send a command result back to the central API.
   */
  sendCommandResult(
    commandId: string,
    ok: boolean,
    data?: unknown,
    error?: string,
  ): void {
    this.send({ type: 'command_result', commandId, ok, data, error });
  }

  /**
   * Gracefully close the connection and stop reconnection.
   */
  close(): void {
    this.closed = true;
    this.stopHeartbeat();

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close(1000, 'Daemon shutting down');
      this.ws = null;
    }
  }

  private send(msg: DaemonMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(serializeDaemonMessage(msg));
    } else {
      this.logger.warn(
        { type: msg.type },
        'Cannot send message: WebSocket not open',
      );
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();

    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState !== WebSocket.OPEN) return;

      this.ws.ping();

      // Set a pong timeout -- if we don't get a pong back within 10s,
      // the connection is dead. Force-terminate to trigger reconnect.
      this.pongTimer = setTimeout(() => {
        this.logger.warn('Pong timeout -- terminating connection');
        this.ws?.terminate();
      }, PONG_TIMEOUT_MS);
    }, this.heartbeatIntervalMs);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.pongTimer) {
      clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }
  }

  /**
   * Schedule a reconnection with exponential backoff and jitter.
   * Never gives up. Reset retry count on successful connection.
   */
  private scheduleReconnect(): void {
    if (this.closed) return;

    const delay = Math.min(
      INITIAL_DELAY_MS * 2 ** this.retryCount + Math.random() * 1000,
      MAX_DELAY_MS,
    );
    this.retryCount++;

    this.logger.info(
      { delayMs: Math.round(delay), retryCount: this.retryCount },
      'Scheduling reconnect',
    );

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }
}
