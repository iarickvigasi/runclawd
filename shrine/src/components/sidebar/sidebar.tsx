'use client';

import Link from 'next/link';
import { useChatStore } from '@/lib/store';
import { NewChatButton } from '@/components/sidebar/new-chat-button';
import { ConversationItem } from '@/components/sidebar/conversation-item';

const styles = {
  sidebar: {
    width: 'var(--sidebar-width)',
    minWidth: 'var(--sidebar-width)',
    height: '100dvh',
    backgroundColor: 'var(--color-bg-secondary)',
    borderRight: '1px solid var(--color-border)',
    display: 'flex',
    flexDirection: 'column' as const,
    transition: 'transform 0.2s ease, margin-left 0.2s ease',
    zIndex: 30,
  },
  sidebarCollapsed: {
    marginLeft: 'calc(-1 * var(--sidebar-width))',
  },
  top: {
    padding: '0.75rem',
    borderBottom: '1px solid var(--color-border)',
  },
  conversations: {
    flex: 1,
    overflowY: 'auto' as const,
    padding: '0.5rem',
  },
  emptyState: {
    padding: '1.5rem 1rem',
    textAlign: 'center' as const,
    color: 'var(--color-text-secondary)',
    fontSize: '0.875rem',
    lineHeight: 1.5,
  },
  bottom: {
    padding: '0.75rem',
    borderTop: '1px solid var(--color-border)',
  },
  settingsLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '8px',
    color: 'var(--color-text-secondary)',
    fontSize: '0.875rem',
    width: '100%',
    transition: 'background-color 0.15s ease',
    textDecoration: 'none',
  },
};

function SmallGearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function Sidebar() {
  const sidebarOpen = useChatStore((state) => state.sidebarOpen);
  const conversations = useChatStore((state) => state.conversations);
  const activeConversationId = useChatStore((state) => state.activeConversationId);

  return (
    <>
      <nav
        style={{
          ...styles.sidebar,
          ...(!sidebarOpen ? styles.sidebarCollapsed : {}),
        }}
        aria-label="Sidebar"
        className="sidebar"
      >
        <div style={styles.top}>
          <NewChatButton />
        </div>
        <div style={styles.conversations}>
          {conversations.length === 0 ? (
            <p style={styles.emptyState}>No conversations yet</p>
          ) : (
            conversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                isActive={conversation.id === activeConversationId}
              />
            ))
          )}
        </div>
        <div style={styles.bottom}>
          <Link href="/settings" style={styles.settingsLink} className="sidebar-settings-link">
            <SmallGearIcon />
            Settings
          </Link>
        </div>
      </nav>
      <style>{`
        /* Mobile: sidebar overlays as drawer */
        @media (max-width: 768px) {
          .sidebar {
            position: fixed !important;
            left: 0;
            top: 0;
            margin-left: 0 !important;
            transform: translateX(${sidebarOpen ? '0' : '-100%'});
          }
        }

        .sidebar-settings-link:hover {
          background-color: var(--color-hover);
        }
      `}</style>
    </>
  );
}
