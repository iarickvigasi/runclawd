'use client';

import { useEffect } from 'react';
import { useChatStore } from '@/lib/store';
import { useGateway } from '@/hooks/use-gateway';
import { useShrineChat } from '@/hooks/use-chat';
import { MessageList } from './message-list';
import { ChatInput } from './chat-input';

const styles = {
  panel: {
    display: 'flex',
    flexDirection: 'column' as const,
    flex: 1,
    minHeight: 0,
    height: '100%',
  },
  connectionBanner: {
    padding: '0.5rem 1rem',
    textAlign: 'center' as const,
    fontSize: '0.8125rem',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-bg-tertiary)',
    borderBottom: '1px solid var(--color-border)',
  },
};

/**
 * Main chat area: MessageList + ChatInput.
 *
 * Uses useGateway for connection and useShrineChat for chat operations.
 * Shows connection status banner when disconnected.
 * Fetches conversation list on mount.
 */
export function ChatPanel() {
  const connectionStatus = useChatStore((state) => state.connectionStatus);
  const isStreaming = useChatStore((state) => state.isStreaming);
  const error = useChatStore((state) => state.error);
  const clearError = useChatStore((state) => state.clearError);

  const { getClient } = useGateway();
  const { sendMessage, stopGeneration, loadConversations } = useShrineChat(getClient);

  // Load conversations when connected
  useEffect(() => {
    if (connectionStatus === 'connected') {
      loadConversations();
    }
  }, [connectionStatus, loadConversations]);

  // Auto-clear errors after 5 seconds
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(clearError, 5000);
    return () => clearTimeout(timer);
  }, [error, clearError]);

  const isDisconnected = connectionStatus !== 'connected';

  return (
    <div style={styles.panel}>
      {isDisconnected && (
        <div style={styles.connectionBanner}>
          {connectionStatus === 'connecting'
            ? 'Connecting to your Shikigami...'
            : connectionStatus === 'error'
              ? 'Connection error. Retrying...'
              : 'Disconnected. Attempting to reconnect...'}
        </div>
      )}
      {error && (
        <div style={{ ...styles.connectionBanner, color: '#ef4444' }}>
          {error}
        </div>
      )}
      <MessageList />
      <ChatInput
        onSend={sendMessage}
        onStop={stopGeneration}
        isStreaming={isStreaming}
        disabled={isDisconnected}
      />
    </div>
  );
}
