import { create } from 'zustand';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface Conversation {
  id: string;
  title: string;
  lastMessage: number;
  sessionKey: string;
}

export interface ChatStore {
  // Messages for current conversation
  messages: Message[];
  streamingText: string;
  isStreaming: boolean;
  // Conversation list
  conversations: Conversation[];
  activeConversationId: string | null;
  // UI state
  sidebarOpen: boolean;
  // Actions
  addMessage: (msg: Message) => void;
  setStreamingText: (text: string) => void;
  appendStreamingText: (delta: string) => void;
  finalizeStreaming: (finalText: string) => void;
  setActiveConversation: (id: string) => void;
  setConversations: (conversations: Conversation[]) => void;
  toggleSidebar: () => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  streamingText: '',
  isStreaming: false,
  conversations: [],
  activeConversationId: null,
  sidebarOpen: true,

  addMessage: (msg) =>
    set((state) => ({ messages: [...state.messages, msg] })),

  setStreamingText: (text) =>
    set({ streamingText: text, isStreaming: true }),

  appendStreamingText: (delta) =>
    set((state) => ({ streamingText: state.streamingText + delta })),

  finalizeStreaming: (finalText) =>
    set((state) => ({
      messages: [
        ...state.messages,
        {
          id: crypto.randomUUID(),
          role: 'assistant' as const,
          content: finalText,
          timestamp: Date.now(),
        },
      ],
      streamingText: '',
      isStreaming: false,
    })),

  setActiveConversation: (id) =>
    set({ activeConversationId: id, messages: [] }),

  setConversations: (conversations) =>
    set({ conversations }),

  toggleSidebar: () =>
    set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  clearMessages: () =>
    set({ messages: [], streamingText: '', isStreaming: false }),
}));
