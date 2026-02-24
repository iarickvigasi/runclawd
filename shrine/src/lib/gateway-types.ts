/**
 * OpenClaw Gateway JSON-RPC Protocol Types
 *
 * Types for the WebSocket communication between the Shrine browser client
 * and the OpenClaw gateway (via the server-side proxy).
 */

/** A single frame on the gateway WebSocket */
export interface GatewayFrame {
  type: 'req' | 'res' | 'event';
  /** Request/response correlation ID */
  id?: string;
  /** RPC method name (for requests) */
  method?: string;
  /** RPC parameters (for requests) */
  params?: Record<string, unknown>;
  /** Whether the response succeeded */
  ok?: boolean;
  /** Response payload or event data */
  payload?: unknown;
  /** Error details */
  error?: { code: string; message: string };
  /** Event name (for event frames) */
  event?: string;
  /** Event sequence number */
  seq?: number;
}

/** Streaming text chunk event payload */
export interface TextChunkPayload {
  text: string;
  blockIndex: number;
}

/** Tool start event payload */
export interface ToolStartPayload {
  name: string;
  args: Record<string, unknown>;
}

/** Tool result event payload */
export interface ToolResultPayload {
  name: string;
  result: string;
}

/** Thinking event payload */
export interface ThinkingPayload {
  content: string;
}

/** Message end event payload */
export interface MessageEndPayload {
  finalText: string;
  toolsSummary: unknown[];
}

/** Error event payload */
export interface ErrorPayload {
  code: string;
  message: string;
}

/** Discriminated union of all streaming event payloads */
export type StreamingEvent =
  | { type: 'text_chunk'; payload: TextChunkPayload }
  | { type: 'tool_start'; payload: ToolStartPayload }
  | { type: 'tool_result'; payload: ToolResultPayload }
  | { type: 'thinking'; payload: ThinkingPayload }
  | { type: 'message_end'; payload: MessageEndPayload }
  | { type: 'error'; payload: ErrorPayload };

/** A chat message in the conversation */
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

/** A conversation/session entry */
export interface Conversation {
  id: string;
  title: string;
  lastMessage: number;
  sessionKey: string;
}

/** Connection status for the gateway */
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';
