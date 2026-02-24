'use client';

import { useChatStore } from '@/lib/store';
import type { Conversation } from '@/lib/gateway-types';

const styles = {
  item: {
    display: 'flex',
    alignItems: 'center',
    padding: '0.625rem 0.75rem',
    borderRadius: '8px',
    cursor: 'pointer',
    width: '100%',
    textAlign: 'left' as const,
    transition: 'background-color 0.15s ease',
    color: 'var(--color-text)',
    fontSize: '0.875rem',
    lineHeight: 1.4,
    overflow: 'hidden',
  },
  title: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
    flex: 1,
  },
};

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
}

export function ConversationItem({ conversation, isActive }: ConversationItemProps) {
  const setActiveConversation = useChatStore((state) => state.setActiveConversation);

  return (
    <>
      <button
        type="button"
        style={{
          ...styles.item,
          backgroundColor: isActive ? 'var(--color-active)' : 'transparent',
        }}
        onClick={() => setActiveConversation(conversation.id)}
        className="conversation-item"
      >
        <span style={styles.title}>{conversation.title}</span>
      </button>
      <style>{`
        .conversation-item:hover {
          background-color: var(--color-hover) !important;
        }
        .conversation-item:active {
          background-color: var(--color-active) !important;
        }
      `}</style>
    </>
  );
}
