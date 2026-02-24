'use client';

import { useEffect } from 'react';
import clsx from 'clsx';
import { useChatStore } from '@/lib/store';
import { Sidebar } from '@/components/sidebar/sidebar';
import { Header } from '@/components/layout/header';

const styles = {
  wrapper: {
    display: 'flex',
    height: '100dvh',
    overflow: 'hidden',
    position: 'relative' as const,
  },
  overlay: {
    position: 'fixed' as const,
    inset: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 20,
    opacity: 0,
    pointerEvents: 'none' as const,
    transition: 'opacity 0.2s ease',
  },
  overlayVisible: {
    opacity: 1,
    pointerEvents: 'auto' as const,
  },
  main: {
    display: 'flex',
    flexDirection: 'column' as const,
    flex: 1,
    minWidth: 0,
    height: '100dvh',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column' as const,
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const sidebarOpen = useChatStore((state) => state.sidebarOpen);
  const toggleSidebar = useChatStore((state) => state.toggleSidebar);

  // Close sidebar on mobile when route changes or escape key
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && sidebarOpen) {
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
          toggleSidebar();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen, toggleSidebar]);

  return (
    <div style={styles.wrapper}>
      <Sidebar />
      {/* Mobile overlay when sidebar is open */}
      <div
        className="sidebar-overlay"
        style={{
          ...styles.overlay,
          ...(sidebarOpen ? styles.overlayVisible : {}),
        }}
        onClick={toggleSidebar}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            toggleSidebar();
          }
        }}
        role="button"
        tabIndex={-1}
        aria-label="Close sidebar"
      />
      <div style={styles.main}>
        <Header />
        <div style={styles.content}>
          {children}
        </div>
      </div>
      <style>{`
        /* Mobile overlay only visible on small screens */
        @media (min-width: 769px) {
          .sidebar-overlay {
            display: none !important;
          }
        }

        /* Chat placeholder styles */
        .chat-placeholder {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2rem;
        }

        .chat-placeholder-content {
          text-align: center;
          max-width: 480px;
        }

        .chat-placeholder-title {
          font-size: 1.5rem;
          font-weight: 600;
          color: var(--color-text);
          margin-bottom: 0.5rem;
        }

        .chat-placeholder-text {
          color: var(--color-text-secondary);
          font-size: 1rem;
          line-height: 1.5;
        }
      `}</style>
    </div>
  );
}
