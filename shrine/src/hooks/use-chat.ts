'use client';

import { useCallback, useRef } from 'react';
import type { GatewayClient } from '@/lib/gateway-client';
import type { TextChunkPayload, MessageEndPayload, ErrorPayload, Conversation } from '@/lib/gateway-types';
import { useChatStore } from '@/lib/store';

/**
 * Chat hook managing message send, streaming events, and stop.
 *
 * Depends on the gateway client from useGateway.
 */
export function useShrineChat(getClient: () => GatewayClient | null) {
  const addMessage = useChatStore((state) => state.addMessage);
  const appendStreamingText = useChatStore((state) => state.appendStreamingText);
  const finalizeStreaming = useChatStore((state) => state.finalizeStreaming);
  const setStreamingText = useChatStore((state) => state.setStreamingText);
  const setConversations = useChatStore((state) => state.setConversations);
  const setActiveConversation = useChatStore((state) => state.setActiveConversation);
  const clearMessages = useChatStore((state) => state.clearMessages);
  const setError = useChatStore((state) => state.setError);
  const setMessages = useChatStore((state) => state.setMessages);

  // Track active event handlers for cleanup
  const handlersRef = useRef<{
    textChunk: ((payload: unknown) => void) | null;
    messageEnd: ((payload: unknown) => void) | null;
    error: ((payload: unknown) => void) | null;
  }>({ textChunk: null, messageEnd: null, error: null });

  const cleanupHandlers = useCallback(() => {
    const client = getClient();
    if (!client) return;
    const { textChunk, messageEnd, error } = handlersRef.current;
    if (textChunk) client.off('text_chunk', textChunk);
    if (messageEnd) client.off('message_end', messageEnd);
    if (error) client.off('error', error);
    handlersRef.current = { textChunk: null, messageEnd: null, error: null };
  }, [getClient]);

  const sendMessage = useCallback(
    async (text: string) => {
      const client = getClient();
      if (!client || !client.isConnected) {
        setError('Not connected to gateway');
        return;
      }

      // Add user message immediately
      addMessage({
        id: crypto.randomUUID(),
        role: 'user',
        content: text,
        timestamp: Date.now(),
      });

      // Start streaming state
      setStreamingText('');

      // Clean up any previous handlers
      cleanupHandlers();

      // Subscribe to streaming events
      const textChunkHandler = (payload: unknown) => {
        const data = payload as TextChunkPayload;
        appendStreamingText(data.text);
      };

      const messageEndHandler = (payload: unknown) => {
        const data = payload as MessageEndPayload;
        finalizeStreaming(data.finalText);
        cleanupHandlers();
      };

      const errorHandler = (payload: unknown) => {
        const data = payload as ErrorPayload;
        setError(data.message);
        finalizeStreaming('');
        cleanupHandlers();
      };

      handlersRef.current = {
        textChunk: textChunkHandler,
        messageEnd: messageEndHandler,
        error: errorHandler,
      };

      client.on('text_chunk', textChunkHandler);
      client.on('message_end', messageEndHandler);
      client.on('error', errorHandler);

      // Send via agent.request for streaming
      try {
        await client.request('agent.request', { text });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to send message';
        setError(message);
        finalizeStreaming('');
        cleanupHandlers();
      }
    },
    [getClient, addMessage, setStreamingText, appendStreamingText, finalizeStreaming, setError, cleanupHandlers],
  );

  const stopGeneration = useCallback(() => {
    cleanupHandlers();
    // Finalize with whatever streaming text we have
    const currentText = useChatStore.getState().streamingText;
    if (currentText) {
      finalizeStreaming(currentText);
    } else {
      useChatStore.setState({ isStreaming: false, streamingText: '' });
    }
  }, [cleanupHandlers, finalizeStreaming]);

  const loadConversations = useCallback(async () => {
    const client = getClient();
    if (!client || !client.isConnected) return;

    try {
      const result = (await client.request('sessions.list')) as Conversation[] | { sessions: Conversation[] };
      const sessions = Array.isArray(result) ? result : (result as { sessions: Conversation[] }).sessions ?? [];
      setConversations(sessions);
    } catch {
      // Silently fail -- conversations will show empty
    }
  }, [getClient, setConversations]);

  const loadHistory = useCallback(
    async (sessionKey: string, limit = 50) => {
      const client = getClient();
      if (!client || !client.isConnected) return;

      try {
        const result = (await client.request('sessions.history', {
          sessionKey,
          limit,
        })) as { messages: Array<{ role: string; content: string; timestamp?: number }> } | Array<{ role: string; content: string; timestamp?: number }>;

        const messages = Array.isArray(result)
          ? result
          : (result as { messages: Array<{ role: string; content: string; timestamp?: number }> }).messages ?? [];

        setMessages(
          messages.map((msg) => ({
            id: crypto.randomUUID(),
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
            timestamp: msg.timestamp ?? Date.now(),
          })),
        );
      } catch {
        // Silently fail
      }
    },
    [getClient, setMessages],
  );

  const switchConversation = useCallback(
    async (id: string) => {
      const conversations = useChatStore.getState().conversations;
      const conversation = conversations.find((c) => c.id === id);
      if (!conversation) return;

      setActiveConversation(id);
      await loadHistory(conversation.sessionKey);
    },
    [setActiveConversation, loadHistory],
  );

  const newConversation = useCallback(() => {
    const newId = crypto.randomUUID();
    const store = useChatStore.getState();
    store.setConversations([
      {
        id: newId,
        title: 'New conversation',
        lastMessage: Date.now(),
        sessionKey: newId,
      },
      ...store.conversations,
    ]);
    setActiveConversation(newId);
    clearMessages();
  }, [setActiveConversation, clearMessages]);

  return {
    sendMessage,
    stopGeneration,
    loadConversations,
    loadHistory,
    switchConversation,
    newConversation,
  };
}
