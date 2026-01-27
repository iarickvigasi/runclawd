import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import DashboardLayout from '@/app/dashboard/layout';

describe('DashboardLayout', () => {
  it('renders sidebar', () => {
    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );
    expect(screen.getByText('ClawdBot')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders header', () => {
    render(
      <DashboardLayout>
        <div>Content</div>
      </DashboardLayout>
    );
    expect(screen.getByTestId('user-button')).toBeInTheDocument();
  });

  it('renders children in main area', () => {
    render(
      <DashboardLayout>
        <div data-testid="child-content">My Content</div>
      </DashboardLayout>
    );
    expect(screen.getByTestId('child-content')).toBeInTheDocument();
    expect(screen.getByText('My Content')).toBeInTheDocument();
  });
});
