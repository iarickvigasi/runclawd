import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

import { DashboardSidebar } from '@/components/layout/dashboard-sidebar';
import { mockSignOut } from '../../setup';

describe('DashboardSidebar', () => {
  it('renders ClawdBot brand link', () => {
    render(<DashboardSidebar />);
    expect(screen.getByText('ClawdBot')).toBeInTheDocument();
  });

  it('renders Dashboard nav link', () => {
    render(<DashboardSidebar />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders Billing nav link', () => {
    render(<DashboardSidebar />);
    expect(screen.getByText('Billing')).toBeInTheDocument();
  });

  it('renders Settings nav link', () => {
    render(<DashboardSidebar />);
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders Sign Out button', () => {
    render(<DashboardSidebar />);
    expect(screen.getByText('Sign Out')).toBeInTheDocument();
  });

  it('calls signOut on Sign Out click', () => {
    render(<DashboardSidebar />);
    fireEvent.click(screen.getByText('Sign Out'));
    expect(mockSignOut).toHaveBeenCalledWith({ redirectUrl: '/' });
  });
});
