import { create } from 'zustand';
import type { Message, Conversation, ConnectionStatus } from '@/lib/gateway-types';

export type { Message, Conversation };

export interface ChatStore {
  // Messages for current conversation
  messages: Message[];
  streamingText: string;
  isStreaming: boolean;
  // Conversation list
  conversations: Conversation[];
  activeConversationId: string | null;
  // Connection state
  connectionStatus: ConnectionStatus;
  error: string | null;
  // UI state
  sidebarOpen: boolean;
  // Actions -- messages
  addMessage: (msg: Message) => void;
  setMessages: (messages: Message[]) => void;
  setStreamingText: (text: string) => void;
  appendStreamingText: (delta: string) => void;
  finalizeStreaming: (finalText: string) => void;
  clearMessages: () => void;
  // Actions -- conversations
  setActiveConversation: (id: string) => void;
  setConversations: (conversations: Conversation[]) => void;
  // Actions -- connection
  setConnectionStatus: (status: ConnectionStatus) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  // Actions -- UI
  toggleSidebar: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  streamingText: '',
  isStreaming: false,
  conversations: [],
  activeConversationId: null,
  connectionStatus: 'disconnected',
  error: null,
  sidebarOpen: true,

  addMessage: (msg) =>
    set((state) => ({ messages: [...state.messages, msg] })),

  setMessages: (messages) =>
    set({ messages }),

  setStreamingText: (text) =>
    set({ streamingText: text, isStreaming: true }),

  appendStreamingText: (delta) =>
    set((state) => ({ streamingText: state.streamingText + delta })),

  finalizeStreaming: (finalText) =>
    set((state) => ({
      messages: finalText
        ? [
            ...state.messages,
            {
              id: crypto.randomUUID(),
              role: 'assistant' as const,
              content: finalText,
              timestamp: Date.now(),
            },
          ]
        : state.messages,
      streamingText: '',
      isStreaming: false,
    })),

  clearMessages: () =>
    set({ messages: [], streamingText: '', isStreaming: false }),

  setActiveConversation: (id) =>
    set({ activeConversationId: id, messages: [] }),

  setConversations: (conversations) =>
    set({ conversations }),

  setConnectionStatus: (connectionStatus) =>
    set({ connectionStatus }),

  setError: (error) =>
    set({ error }),

  clearError: () =>
    set({ error: null }),

  toggleSidebar: () =>
    set((state) => ({ sidebarOpen: !state.sidebarOpen })),
}));
