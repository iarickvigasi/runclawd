/**
 * WebSocket API Route Placeholder
 *
 * Actual WebSocket handling is done by the custom server (server.ts)
 * which intercepts upgrade requests on /api/ws. This route file exists
 * to prevent Next.js from serving 404 on the path and to document the
 * WebSocket proxy endpoint.
 *
 * The custom server:
 * 1. Accepts browser WebSocket connections on /api/ws
 * 2. Creates an upstream connection to OpenClaw gateway (localhost:18789)
 * 3. Injects GATEWAY_TOKEN for auth (stays server-side, SECR-05)
 * 4. Forwards all frames bidirectionally: browser <-> proxy <-> OpenClaw
 */

import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: 'WEBSOCKET_ONLY',
        message: 'This endpoint accepts WebSocket connections only. Connect via wss:// protocol.',
      },
    },
    { status: 426 },
  );
}
