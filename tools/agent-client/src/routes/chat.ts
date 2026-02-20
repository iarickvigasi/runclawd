import { errorResponse, successResponse } from '@shikigami/types';
import { Hono } from 'hono';
import type { Env } from '../env.js';
import type { OpenClawClient } from '../openclaw/client.js';
import { checkCombinedHealth } from '../openclaw/health.js';
import type { GatewayConfig } from '../openclaw/interface.js';

/**
 * Chat and tool invocation routes.
 * All routes delegate to the OpenClaw client abstraction -- never direct fetch to Gateway URLs.
 * Agent-client is stateless about users: caller provides gatewayUrl and authToken per request.
 */
export function createChatRoutes(client: OpenClawClient, env: Env): Hono {
  const app = new Hono();

  /**
   * POST /chat
   * Send messages to a user's OpenClaw agent via Gateway Chat Completions API.
   */
  app.post('/chat', async (c) => {
    const body = await c.req.json().catch(() => null);

    if (!body) {
      return c.json(errorResponse('INVALID_REQUEST', 'Invalid JSON body'), 400);
    }

    const { gatewayUrl, authToken, messages } = body as {
      gatewayUrl?: string;
      authToken?: string;
      messages?: unknown[];
    };

    if (!gatewayUrl || !authToken) {
      return c.json(
        errorResponse(
          'INVALID_REQUEST',
          'gatewayUrl and authToken are required',
        ),
        400,
      );
    }

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return c.json(
        errorResponse('INVALID_REQUEST', 'messages must be a non-empty array'),
        400,
      );
    }

    const config: GatewayConfig = { gatewayUrl, authToken };
    const result = await client.sendMessage(
      config,
      messages as Array<{
        role: 'user' | 'assistant' | 'system';
        content: string;
      }>,
    );

    if (!result.ok) {
      return c.json(
        errorResponse(result.error.code, result.error.message),
        502,
      );
    }

    return c.json(successResponse(result.data));
  });

  /**
   * POST /tools/invoke
   * Invoke a tool on a user's OpenClaw agent via Gateway Tools Invoke API.
   */
  app.post('/tools/invoke', async (c) => {
    const body = await c.req.json().catch(() => null);

    if (!body) {
      return c.json(errorResponse('INVALID_REQUEST', 'Invalid JSON body'), 400);
    }

    const { gatewayUrl, authToken, toolName, parameters } = body as {
      gatewayUrl?: string;
      authToken?: string;
      toolName?: string;
      parameters?: Record<string, unknown>;
    };

    if (!gatewayUrl || !authToken) {
      return c.json(
        errorResponse(
          'INVALID_REQUEST',
          'gatewayUrl and authToken are required',
        ),
        400,
      );
    }

    if (!toolName) {
      return c.json(
        errorResponse('INVALID_REQUEST', 'toolName is required'),
        400,
      );
    }

    const config: GatewayConfig = { gatewayUrl, authToken };
    const result = await client.invokeTool(config, {
      toolName,
      parameters: parameters ?? {},
    });

    if (!result.ok) {
      return c.json(
        errorResponse(result.error.code, result.error.message),
        502,
      );
    }

    return c.json(successResponse(result.data));
  });

  /**
   * GET /agents/:userId/health
   * Check combined health of a user's VPS and OpenClaw Gateway.
   * Runs VPS and Gateway checks in parallel.
   */
  app.get('/agents/:userId/health', async (c) => {
    const gatewayUrl = c.req.query('gatewayUrl');
    const authToken = c.req.query('authToken');
    const ipv4 = c.req.query('ipv4');

    if (!gatewayUrl || !authToken || !ipv4) {
      return c.json(
        errorResponse(
          'INVALID_REQUEST',
          'gatewayUrl, authToken, and ipv4 query params are required',
        ),
        400,
      );
    }

    const config: GatewayConfig = { gatewayUrl, authToken };
    const result = await checkCombinedHealth(
      config,
      ipv4,
      env.HEALTH_TIMEOUT_MS,
    );

    if (!result.ok) {
      return c.json(
        errorResponse(result.error.code, result.error.message),
        502,
      );
    }

    return c.json(successResponse(result.data));
  });

  return app;
}
