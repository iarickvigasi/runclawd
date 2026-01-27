import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { XTermTerminal } from '@/components/features/terminal/xterm-terminal';

// Mock CSS import
vi.mock('@xterm/xterm/css/xterm.css', () => ({}));

describe('XTermTerminal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders terminal container', () => {
    const { container } = render(<XTermTerminal instanceId="inst_test" />);
    expect(container.querySelector('.h-full.w-full')).toBeInTheDocument();
  });

  it('shows connecting overlay initially', () => {
    render(<XTermTerminal instanceId="inst_test" />);
    expect(screen.getByText('Connecting...')).toBeInTheDocument();
  });

  it('renders the relative container', () => {
    const { container } = render(<XTermTerminal instanceId="inst_test" />);
    expect(container.querySelector('.relative')).toBeInTheDocument();
  });
});
