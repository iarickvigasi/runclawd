'use client';

import { useEffect } from 'react';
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
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column' as const,
    minHeight: 0,
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const sidebarOpen = useChatStore((state) => state.sidebarOpen);
  const toggleSidebar = useChatStore((state) => state.toggleSidebar);

  // Close sidebar on mobile when escape key pressed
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
      `}</style>
    </div>
  );
}
