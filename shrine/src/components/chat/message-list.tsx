'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useChatStore } from '@/lib/store';
import { Message } from './message';

const styles = {
  container: {
    flex: 1,
    overflowY: 'auto' as const,
    minHeight: 0,
  },
  emptyState: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    padding: '2rem',
  },
  emptyContent: {
    textAlign: 'center' as const,
    maxWidth: '480px',
  },
  emptyTitle: {
    fontSize: '1.25rem',
    fontWeight: 600,
    color: 'var(--color-text)',
    marginBottom: '0.5rem',
  },
  emptyText: {
    color: 'var(--color-text-secondary)',
    fontSize: '0.9375rem',
    lineHeight: 1.6,
  },
};

/**
 * Scrollable message list with auto-scroll to bottom on new messages.
 *
 * Auto-scrolls when new messages arrive or streaming text updates,
 * but NOT if the user has manually scrolled up.
 */
export function MessageList() {
  const messages = useChatStore((state) => state.messages);
  const streamingText = useChatStore((state) => state.streamingText);
  const isStreaming = useChatStore((state) => state.isStreaming);

  const containerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);

  // Check if user is at or near the bottom
  const checkIfAtBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const threshold = 100;
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
  }, []);

  // Scroll to bottom if the user is near the bottom
  const scrollToBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el || !isAtBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  // Auto-scroll on new messages or streaming text
  useEffect(() => {
    scrollToBottom();
  }, [messages.length, streamingText, scrollToBottom]);

  if (messages.length === 0 && !isStreaming) {
    return (
      <div style={styles.container}>
        <div style={styles.emptyState}>
          <div style={styles.emptyContent}>
            <h2 style={styles.emptyTitle}>Start a conversation with your Shikigami</h2>
            <p style={styles.emptyText}>
              Type a message below to begin.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={styles.container}
      onScroll={checkIfAtBottom}
    >
      {messages.map((msg) => (
        <Message key={msg.id} role={msg.role} content={msg.content} />
      ))}
      {isStreaming && (
        <Message
          role="assistant"
          content={streamingText}
          isStreaming
        />
      )}
    </div>
  );
}
