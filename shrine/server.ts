/**
 * Custom server for the Shrine webapp.
 *
 * Wraps the Next.js standalone request handler and intercepts WebSocket
 * upgrade requests on /api/ws. Uses the `ws` library to proxy WebSocket
 * connections to the OpenClaw gateway on localhost:18789.
 *
 * The browser connects to wss://<subdomain>.shikigami.dev/api/ws.
 * This proxy injects the GATEWAY_TOKEN, keeping auth server-side (SECR-05).
 */

import { createServer, type IncomingMessage } from 'node:http';
import { parse } from 'node:url';
import type { Duplex } from 'node:stream';
import next from 'next';
import { WebSocketServer, WebSocket } from 'ws';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME ?? '0.0.0.0';
const port = Number.parseInt(process.env.PORT ?? '3000', 10);
const gatewayUrl = process.env.GATEWAY_URL ?? 'ws://127.0.0.1:18789';
const gatewayToken = process.env.GATEWAY_TOKEN ?? '';

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? '/', true);
    handle(req, res, parsedUrl);
  });

  // WebSocket server for /api/ws path (no-server mode)
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const { pathname } = parse(req.url ?? '/', true);

    if (pathname === '/api/ws') {
      wss.handleUpgrade(req, socket, head, (browserWs) => {
        wss.emit('connection', browserWs, req);
      });
    } else {
      // Let Next.js handle HMR WebSocket in dev
      if (dev) return;
      socket.destroy();
    }
  });

  wss.on('connection', (browserWs: WebSocket) => {
    // Create upstream connection to OpenClaw gateway
    const gatewayWs = new WebSocket(gatewayUrl);
    let gatewayReady = false;
    const buffered: string[] = [];

    gatewayWs.on('open', () => {
      // Send auth handshake if token is configured
      if (gatewayToken) {
        gatewayWs.send(
          JSON.stringify({
            type: 'req',
            id: '__auth__',
            method: 'connect.hello',
            params: { token: gatewayToken },
          }),
        );
      }
      gatewayReady = true;
      // Flush any buffered messages
      for (const msg of buffered) {
        gatewayWs.send(msg);
      }
      buffered.length = 0;
    });

    // Forward gateway -> browser
    gatewayWs.on('message', (data: Buffer | string) => {
      if (browserWs.readyState === WebSocket.OPEN) {
        browserWs.send(data.toString());
      }
    });

    // Forward browser -> gateway
    browserWs.on('message', (data: Buffer | string) => {
      if (gatewayReady && gatewayWs.readyState === WebSocket.OPEN) {
        gatewayWs.send(data.toString());
      } else {
        // Buffer messages until gateway is ready
        buffered.push(data.toString());
      }
    });

    // Cleanup on browser disconnect
    browserWs.on('close', () => {
      if (gatewayWs.readyState === WebSocket.OPEN || gatewayWs.readyState === WebSocket.CONNECTING) {
        gatewayWs.close();
      }
    });

    // Cleanup on gateway disconnect
    gatewayWs.on('close', () => {
      if (browserWs.readyState === WebSocket.OPEN) {
        browserWs.close();
      }
    });

    // Error handling
    gatewayWs.on('error', () => {
      if (browserWs.readyState === WebSocket.OPEN) {
        browserWs.send(
          JSON.stringify({
            type: 'event',
            event: 'error',
            payload: { code: 'GATEWAY_ERROR', message: 'Gateway connection failed' },
          }),
        );
        browserWs.close();
      }
    });

    browserWs.on('error', () => {
      if (gatewayWs.readyState === WebSocket.OPEN) {
        gatewayWs.close();
      }
    });
  });

  server.listen(port, () => {
    // Production uses structured logging; dev uses readable output
    if (dev) {
      console.log(`> Shrine ready on http://${hostname}:${port}`);
    }
  });
});
