'use client';

import type { GatewayFrame } from '@/lib/gateway-types';

type EventHandler = (payload: unknown) => void;

/**
 * GatewayClient manages the browser-side WebSocket connection to the
 * Shrine's WebSocket proxy endpoint (NOT directly to OpenClaw).
 *
 * The proxy handles OpenClaw authentication server-side.
 */
export class GatewayClient {
  private ws: WebSocket | null = null;
  private requestId = 0;
  private pending = new Map<string, { resolve: (value: unknown) => void; reject: (reason: unknown) => void }>();
  private eventHandlers = new Map<string, EventHandler[]>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectDelay = 1000;
  private maxReconnectDelay = 30000;
  private url: string | null = null;
  private shouldReconnect = true;
  private visibilityHandler: (() => void) | null = null;

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Connect to the Shrine's WebSocket proxy endpoint.
   * The proxy forwards to OpenClaw on localhost:18789.
   */
  connect(url: string): Promise<void> {
    this.url = url;
    this.shouldReconnect = true;
    return this.createConnection(url);
  }

  private createConnection(url: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      try {
        this.ws = new WebSocket(url);
      } catch (err) {
        reject(err);
        return;
      }

      this.ws.onopen = () => {
        this.reconnectDelay = 1000;
        this.setupVisibilityHandler();
        resolve();
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const frame: GatewayFrame = JSON.parse(event.data as string);
          this.handleFrame(frame);
        } catch {
          // Ignore malformed frames
        }
      };

      this.ws.onerror = () => {
        // onclose will fire after onerror
        reject(new Error('WebSocket connection error'));
      };

      this.ws.onclose = () => {
        this.cleanupVisibilityHandler();
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        }
      };
    });
  }

  private handleFrame(frame: GatewayFrame): void {
    if (frame.type === 'res' && frame.id) {
      const pending = this.pending.get(frame.id);
      if (pending) {
        this.pending.delete(frame.id);
        if (frame.ok) {
          pending.resolve(frame.payload);
        } else {
          pending.reject(frame.error ?? { code: 'UNKNOWN', message: 'Request failed' });
        }
      }
    } else if (frame.type === 'event' && frame.event) {
      const handlers = this.eventHandlers.get(frame.event);
      if (handlers) {
        for (const handler of handlers) {
          handler(frame.payload);
        }
      }
    }
  }

  /**
   * Send a JSON-RPC request to the gateway.
   * Returns a promise that resolves with the response payload.
   */
  request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = String(++this.requestId);
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket not connected'));
        return;
      }
      this.pending.set(id, { resolve, reject });
      const frame: GatewayFrame = { type: 'req', id, method, params };
      this.ws.send(JSON.stringify(frame));
    });
  }

  /** Subscribe to a gateway event */
  on(event: string, handler: EventHandler): void {
    const handlers = this.eventHandlers.get(event) ?? [];
    handlers.push(handler);
    this.eventHandlers.set(event, handlers);
  }

  /** Unsubscribe from a gateway event */
  off(event: string, handler: EventHandler): void {
    const handlers = this.eventHandlers.get(event);
    if (!handlers) return;
    const index = handlers.indexOf(handler);
    if (index !== -1) {
      handlers.splice(index, 1);
    }
    if (handlers.length === 0) {
      this.eventHandlers.delete(event);
    }
  }

  /** Clean disconnect -- stops reconnection attempts */
  disconnect(): void {
    this.shouldReconnect = false;
    this.cleanupVisibilityHandler();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    // Reject all pending requests
    for (const [id, pending] of this.pending) {
      pending.reject(new Error('Connection closed'));
      this.pending.delete(id);
    }
    if (this.ws) {
      this.ws.onclose = null; // prevent reconnect handler
      this.ws.close();
      this.ws = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.url && this.shouldReconnect) {
        this.createConnection(this.url).catch(() => {
          // Reconnection failed, will retry via onclose
        });
      }
    }, this.reconnectDelay);
    // Exponential backoff: 1s, 2s, 4s, 8s, ... up to 30s
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelay);
  }

  /** Reconnect when tab becomes visible and connection is closed */
  private setupVisibilityHandler(): void {
    if (typeof document === 'undefined') return;
    this.visibilityHandler = () => {
      if (
        document.visibilityState === 'visible' &&
        this.shouldReconnect &&
        this.url &&
        (!this.ws || this.ws.readyState === WebSocket.CLOSED)
      ) {
        this.reconnectDelay = 1000;
        this.createConnection(this.url).catch(() => {
          // Will retry via onclose
        });
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  private cleanupVisibilityHandler(): void {
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }
}
