import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { DashboardHeader } from '@/components/layout/dashboard-header';

describe('DashboardHeader', () => {
  it('renders header element', () => {
    const { container } = render(<DashboardHeader />);
    expect(container.querySelector('header')).toBeInTheDocument();
  });

  it('renders UserButton', () => {
    render(<DashboardHeader />);
    expect(screen.getByTestId('user-button')).toBeInTheDocument();
  });
});
