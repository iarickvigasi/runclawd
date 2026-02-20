import type { Result } from '@shikigami/types';

/**
 * Configuration for connecting to a specific user's OpenClaw Gateway.
 * Provided per-request by the API service (agent-client is stateless about users).
 */
export interface GatewayConfig {
  gatewayUrl: string;
  authToken: string;
}

/**
 * A single chat message in the OpenAI-compatible format.
 */
export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

/**
 * Response from the OpenClaw Gateway's Chat Completions endpoint.
 */
export interface ChatCompletionResponse {
  id: string;
  choices: Array<{ message: ChatMessage }>;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * A tool invocation request sent to the Gateway.
 */
export interface ToolInvocation {
  toolName: string;
  parameters: Record<string, unknown>;
}

/**
 * Response from the Gateway's Tools Invoke endpoint.
 */
export interface ToolResult {
  toolName: string;
  result: unknown;
  error?: string;
}

/**
 * Health status of an OpenClaw Gateway instance.
 */
export interface GatewayHealth {
  reachable: boolean;
  gatewayVersion?: string;
  uptime?: number;
}

/**
 * Health status of the underlying VPS.
 */
export interface VpsHealth {
  status: 'running' | 'stopped' | 'unknown';
  ipv4: string;
  reachable: boolean;
}

/**
 * Contract for all OpenClaw Gateway interactions.
 * All platform code must go through this interface -- never direct HTTP calls.
 */
export interface GatewayClient {
  sendMessage(
    config: GatewayConfig,
    messages: ChatMessage[],
    stream?: boolean,
  ): Promise<Result<ChatCompletionResponse>>;

  invokeTool(
    config: GatewayConfig,
    invocation: ToolInvocation,
  ): Promise<Result<ToolResult>>;

  checkHealth(config: GatewayConfig): Promise<Result<GatewayHealth>>;
}
