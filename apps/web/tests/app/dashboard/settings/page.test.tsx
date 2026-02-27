import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import SettingsPage from '@/app/dashboard/settings/page';

describe('SettingsPage', () => {
  it('renders Account Settings heading', () => {
    render(<SettingsPage />);
    expect(screen.getByText('Account Settings')).toBeInTheDocument();
  });

  it('renders UserProfile component', () => {
    render(<SettingsPage />);
    expect(screen.getByTestId('user-profile')).toBeInTheDocument();
  });
});
