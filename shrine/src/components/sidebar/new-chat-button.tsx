'use client';

import { useChatStore } from '@/lib/store';

const styles = {
  button: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    width: '100%',
    padding: '0.625rem 0.75rem',
    borderRadius: '8px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-accent-text)',
    fontSize: '0.875rem',
    fontWeight: 500,
    transition: 'opacity 0.15s ease',
    border: 'none',
    cursor: 'pointer',
  },
};

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function NewChatButton() {
  const clearMessages = useChatStore((state) => state.clearMessages);

  const handleNewChat = () => {
    // Create a new conversation in the store, clear messages
    // Actual gateway session creation will be handled in Plan 03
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
    store.setActiveConversation(newId);
    clearMessages();
  };

  return (
    <button
      type="button"
      style={styles.button}
      onClick={handleNewChat}
      className="new-chat-btn"
    >
      <PlusIcon />
      New chat
    </button>
  );
}
