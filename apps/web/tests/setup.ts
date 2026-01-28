import '@testing-library/jest-dom/vitest';
import { vi, beforeAll, afterAll, afterEach } from 'vitest';
import React from 'react';

// Mock Next.js router
const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockBack = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

// Mock Next.js Link
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) =>
    React.createElement('a', { href, ...props }, children),
}));

// Mock Next.js font
vi.mock('next/font/google', () => ({
  Inter: () => ({ className: 'inter-mock' }),
}));

// Mock Clerk
const mockSignOut = vi.fn();
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({
    isLoaded: true,
    isSignedIn: true,
    user: {
      id: 'user_test123',
      emailAddresses: [{ emailAddress: 'test@example.com' }],
    },
  }),
  useAuth: () => ({
    isLoaded: true,
    isSignedIn: true,
    userId: 'user_test123',
    getToken: vi.fn().mockResolvedValue('mock_token'),
  }),
  useClerk: () => ({
    signOut: mockSignOut,
  }),
  SignedIn: ({ children }: { children: React.ReactNode }) => children,
  SignedOut: () => null,
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
  UserButton: () => React.createElement('div', { 'data-testid': 'user-button' }, 'UserButton'),
  UserProfile: (props: Record<string, unknown>) => React.createElement('div', { 'data-testid': 'user-profile', ...props }, 'UserProfile'),
}));

vi.mock('@clerk/nextjs/server', () => ({
  clerkMiddleware: vi.fn((handler: Function) => handler),
  createRouteMatcher: vi.fn((patterns: string[]) => {
    return (req: { url: string }) => patterns.some(p => {
      const basePattern = p.replace('(.*)', '');
      return req.url.startsWith(basePattern);
    });
  }),
}));

// Mock lucide-react icons
vi.mock('lucide-react', () => {
  return new Proxy({}, {
    get: (_target, prop) => {
      if (typeof prop === 'string') {
        return (props: Record<string, unknown>) =>
          React.createElement('span', { 'data-testid': `icon-${prop}`, ...props });
      }
      return undefined;
    },
  });
});

// Mock @clawdbot/config for frontend
vi.mock('@clawdbot/config', () => ({
  plans: {
    starter: {
      id: 'starter',
      name: 'Starter',
      description: 'Perfect for personal use',
      price: 29,
      priceId: 'price_starter',
      features: ['2 vCPU cores', '4 GB RAM', '40 GB SSD storage', 'Daily backups'],
      limits: { cpu: 2, memoryGb: 4, storageGb: 40 },
      hetzner: { serverType: 'cx22', volumeSize: 40 },
    },
    pro: {
      id: 'pro',
      name: 'Pro',
      description: 'For power users',
      price: 79,
      priceId: 'price_pro',
      features: ['4 vCPU cores', '8 GB RAM', '100 GB SSD storage', 'Priority support'],
      limits: { cpu: 4, memoryGb: 8, storageGb: 100 },
      hetzner: { serverType: 'cx32', volumeSize: 100 },
    },
    enterprise: {
      id: 'enterprise',
      name: 'Enterprise',
      description: 'For organizations',
      price: 199,
      priceId: 'price_enterprise',
      features: ['8 vCPU cores', '16 GB RAM', '250 GB SSD storage', 'SLA guarantee'],
      limits: { cpu: 8, memoryGb: 16, storageGb: 250 },
      hetzner: { serverType: 'cx42', volumeSize: 250 },
    },
  },
  getPlanById: vi.fn((id: string) => {
    const plans: Record<string, unknown> = {
      starter: { id: 'starter', name: 'Starter', price: 29 },
      pro: { id: 'pro', name: 'Pro', price: 79 },
      enterprise: { id: 'enterprise', name: 'Enterprise', price: 199 },
    };
    return plans[id];
  }),
}));

// Mock xterm
vi.mock('@xterm/xterm', () => ({
  Terminal: vi.fn().mockImplementation(() => ({
    loadAddon: vi.fn(),
    open: vi.fn(),
    write: vi.fn(),
    onData: vi.fn(),
    dispose: vi.fn(),
  })),
}));

vi.mock('@xterm/addon-fit', () => ({
  FitAddon: vi.fn().mockImplementation(() => ({
    fit: vi.fn(),
  })),
}));

vi.mock('@xterm/addon-web-links', () => ({
  WebLinksAddon: vi.fn(),
}));

// Mock environment
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:6001';
process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'pk_test_xxxxx';

beforeAll(() => {
  // Setup before all tests
});

afterEach(() => {
  vi.clearAllMocks();
});

afterAll(() => {
  // Cleanup after all tests
});

export { mockPush, mockReplace, mockBack, mockSignOut };
