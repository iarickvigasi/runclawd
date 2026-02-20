import { err, ok } from '@shikigami/types';
import type { Result } from '@shikigami/types';
import type {
  ChatCompletionResponse,
  ChatMessage,
  GatewayClient,
  GatewayConfig,
  GatewayHealth,
  ToolInvocation,
  ToolResult,
} from './interface.js';

/**
 * HTTP client implementing the GatewayClient interface.
 * All OpenClaw Gateway interactions go through this class.
 *
 * - Authorization Bearer header from config.authToken
 * - Content-Type: application/json for all requests
 * - Never throws exceptions -- all errors returned as Result<T>
 * - Pins to OPENCLAW_IMAGE_TAG for version tracking (INFRA-03)
 */
export class OpenClawClient implements GatewayClient {
  /** The pinned OpenClaw Docker image version per INFRA-03. */
  readonly openclawImageTag: string;

  private readonly timeoutMs: number;

  constructor(openclawImageTag: string, timeoutMs: number = 30000) {
    this.openclawImageTag = openclawImageTag;
    this.timeoutMs = timeoutMs;
  }

  async sendMessage(
    config: GatewayConfig,
    messages: ChatMessage[],
    stream = false,
  ): Promise<Result<ChatCompletionResponse>> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(
        `${config.gatewayUrl}/v1/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.authToken}`,
          },
          body: JSON.stringify({
            model: 'openclaw',
            messages,
            stream,
          }),
          signal: controller.signal,
        },
      );

      clearTimeout(timeout);

      if (!response.ok) {
        return err(
          'GATEWAY_ERROR',
          `Gateway returned HTTP ${response.status}: ${response.statusText}`,
        );
      }

      const body = (await response.json()) as ChatCompletionResponse;
      return ok(body);
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        return err('TIMEOUT', 'Request to Gateway timed out');
      }
      return err('GATEWAY_UNREACHABLE', (e as Error).message);
    }
  }

  async invokeTool(
    config: GatewayConfig,
    invocation: ToolInvocation,
  ): Promise<Result<ToolResult>> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(`${config.gatewayUrl}/tools/invoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.authToken}`,
        },
        body: JSON.stringify({
          toolName: invocation.toolName,
          parameters: invocation.parameters,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        return err(
          'GATEWAY_ERROR',
          `Gateway returned HTTP ${response.status}: ${response.statusText}`,
        );
      }

      const body = (await response.json()) as ToolResult;
      return ok(body);
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        return err('TIMEOUT', 'Tool invocation timed out');
      }
      return err('GATEWAY_UNREACHABLE', (e as Error).message);
    }
  }

  async checkHealth(config: GatewayConfig): Promise<Result<GatewayHealth>> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      // Try a potential /health endpoint first (per RESEARCH.md Open Question 1)
      const healthUrl = `${config.gatewayUrl}/health`;
      let response: Response;

      try {
        response = await fetch(healthUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${config.authToken}`,
          },
          signal: controller.signal,
        });

        if (response.ok) {
          clearTimeout(timeout);
          const body = (await response.json()) as Record<string, unknown>;
          return ok({
            reachable: true,
            gatewayVersion: body.version as string | undefined,
            uptime: body.uptime as number | undefined,
          });
        }
      } catch {
        // /health endpoint doesn't exist or unreachable -- fall through to probe
      }

      // Fallback: minimal chat completions request as reachability probe
      response = await fetch(`${config.gatewayUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.authToken}`,
        },
        body: JSON.stringify({
          model: 'openclaw',
          messages: [{ role: 'user', content: '/status' }],
          stream: false,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      // Even 401 means the gateway is reachable
      if (response.ok || response.status === 401) {
        return ok({ reachable: true });
      }

      return ok({ reachable: false });
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        return ok({ reachable: false });
      }
      return ok({ reachable: false });
    }
  }
}
