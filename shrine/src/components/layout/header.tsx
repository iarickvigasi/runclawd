'use client';

import Link from 'next/link';
import { useChatStore } from '@/lib/store';
import { ThemeToggle } from '@/components/layout/theme-toggle';

const styles = {
  header: {
    height: 'var(--header-height)',
    minHeight: 'var(--header-height)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1rem',
    borderBottom: '1px solid var(--color-border)',
    backgroundColor: 'var(--color-bg)',
    zIndex: 10,
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  hamburger: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    color: 'var(--color-text)',
    transition: 'background-color 0.15s ease',
  },
  title: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--color-text)',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  iconButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    color: 'var(--color-text-secondary)',
    transition: 'background-color 0.15s ease, color 0.15s ease',
  },
};

function HamburgerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2 4.5H16M2 9H16M2 13.5H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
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

export function Header() {
  const toggleSidebar = useChatStore((state) => state.toggleSidebar);

  return (
    <header style={styles.header}>
      <div style={styles.left}>
        <button
          type="button"
          style={styles.hamburger}
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="header-icon-btn"
        >
          <HamburgerIcon />
        </button>
        <span style={styles.title}>Shrine</span>
      </div>
      <div style={styles.right}>
        <ThemeToggle />
        <Link href="/settings" aria-label="Settings">
          <span style={styles.iconButton} className="header-icon-btn">
            <GearIcon />
          </span>
        </Link>
      </div>
      <style>{`
        .header-icon-btn:hover {
          background-color: var(--color-hover);
        }
        .header-icon-btn:active {
          background-color: var(--color-active);
        }
      `}</style>
    </header>
  );
}
