import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OpenClawClient } from '../openclaw/client.js';
import type { GatewayConfig } from '../openclaw/interface.js';

const mockConfig: GatewayConfig = {
  gatewayUrl: 'http://10.0.0.1:18789',
  authToken: 'test-token-123',
};

describe('OpenClawClient', () => {
  let client: OpenClawClient;

  beforeEach(() => {
    client = new OpenClawClient('v2026.2.14', 5000);
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('stores the pinned OpenClaw image tag', () => {
      expect(client.openclawImageTag).toBe('v2026.2.14');
    });
  });

  describe('sendMessage', () => {
    it('returns successful ChatCompletionResponse', async () => {
      const mockResponse = {
        id: 'chatcmpl-123',
        choices: [
          { message: { role: 'assistant', content: 'Hello!' } },
        ],
        model: 'openclaw',
        usage: {
          prompt_tokens: 10,
          completion_tokens: 5,
          total_tokens: 15,
        },
      };

      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify(mockResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      const result = await client.sendMessage(mockConfig, [
        { role: 'user', content: 'Hi' },
      ]);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.id).toBe('chatcmpl-123');
        expect(result.data.choices[0].message.content).toBe('Hello!');
        expect(result.data.model).toBe('openclaw');
      }
    });

    it('sends Authorization header with auth token', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({ id: '1', choices: [], model: 'openclaw' }), {
          status: 200,
        }),
      );

      await client.sendMessage(mockConfig, [
        { role: 'user', content: 'Hi' },
      ]);

      expect(fetch).toHaveBeenCalledWith(
        'http://10.0.0.1:18789/v1/chat/completions',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token-123',
          }),
        }),
      );
    });

    it('sets model to openclaw in request body', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({ id: '1', choices: [], model: 'openclaw' }), {
          status: 200,
        }),
      );

      await client.sendMessage(mockConfig, [
        { role: 'user', content: 'Hi' },
      ]);

      const callArgs = vi.mocked(fetch).mock.calls[0];
      const body = JSON.parse(callArgs[1]?.body as string);
      expect(body.model).toBe('openclaw');
    });

    it('returns err Result on HTTP error', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response('Internal Server Error', {
          status: 500,
          statusText: 'Internal Server Error',
        }),
      );

      const result = await client.sendMessage(mockConfig, [
        { role: 'user', content: 'Hi' },
      ]);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('GATEWAY_ERROR');
        expect(result.error.message).toContain('500');
      }
    });

    it('returns err Result on network error', async () => {
      vi.mocked(fetch).mockRejectedValue(
        new TypeError('fetch failed'),
      );

      const result = await client.sendMessage(mockConfig, [
        { role: 'user', content: 'Hi' },
      ]);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('GATEWAY_UNREACHABLE');
        expect(result.error.message).toContain('fetch failed');
      }
    });
  });

  describe('invokeTool', () => {
    it('returns successful ToolResult', async () => {
      const mockResult = {
        toolName: 'web_search',
        result: { results: ['item1', 'item2'] },
      };

      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify(mockResult), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      const result = await client.invokeTool(mockConfig, {
        toolName: 'web_search',
        parameters: { query: 'test' },
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.toolName).toBe('web_search');
        expect(result.data.result).toEqual({ results: ['item1', 'item2'] });
      }
    });

    it('returns err Result on error response', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response('Bad Request', {
          status: 400,
          statusText: 'Bad Request',
        }),
      );

      const result = await client.invokeTool(mockConfig, {
        toolName: 'web_search',
        parameters: { query: 'test' },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('GATEWAY_ERROR');
        expect(result.error.message).toContain('400');
      }
    });

    it('posts to /tools/invoke endpoint', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({ toolName: 'test', result: null }), {
          status: 200,
        }),
      );

      await client.invokeTool(mockConfig, {
        toolName: 'web_search',
        parameters: { query: 'test' },
      });

      expect(fetch).toHaveBeenCalledWith(
        'http://10.0.0.1:18789/tools/invoke',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token-123',
          }),
        }),
      );
    });
  });

  describe('checkHealth', () => {
    it('returns reachable true when /health endpoint responds', async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(
          JSON.stringify({ version: 'v2026.2.14', uptime: 3600 }),
          { status: 200 },
        ),
      );

      const result = await client.checkHealth(mockConfig);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.reachable).toBe(true);
        expect(result.data.gatewayVersion).toBe('v2026.2.14');
        expect(result.data.uptime).toBe(3600);
      }
    });

    it('returns reachable false on network error', async () => {
      vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));

      const result = await client.checkHealth(mockConfig);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.reachable).toBe(false);
      }
    });
  });
});
