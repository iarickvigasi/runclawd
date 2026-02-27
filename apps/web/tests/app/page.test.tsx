import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import HomePage from '@/app/page';

describe('HomePage', () => {
  it('renders header with ClawdBot brand', () => {
    render(<HomePage />);
    expect(screen.getByText('ClawdBot')).toBeInTheDocument();
  });

  it('renders Sign In link', () => {
    render(<HomePage />);
    expect(screen.getByText('Sign In')).toBeInTheDocument();
  });

  it('renders Get Started link', () => {
    render(<HomePage />);
    expect(screen.getByText('Get Started')).toBeInTheDocument();
  });

  it('renders hero section', () => {
    render(<HomePage />);
    expect(screen.getByText('Your Personal AI Assistant')).toBeInTheDocument();
    expect(screen.getByText('Hosted & Ready')).toBeInTheDocument();
  });

  it('renders features section', () => {
    render(<HomePage />);
    expect(screen.getByText('Why ClawdBot?')).toBeInTheDocument();
    expect(screen.getByText('Zero Setup')).toBeInTheDocument();
    expect(screen.getByText('Dedicated Resources')).toBeInTheDocument();
    expect(screen.getByText('Secure Access')).toBeInTheDocument();
  });

  it('renders pricing section with plan prices', () => {
    render(<HomePage />);
    expect(screen.getByText('Simple Pricing')).toBeInTheDocument();
    expect(screen.getByText('$29')).toBeInTheDocument();
    expect(screen.getByText('$79')).toBeInTheDocument();
    expect(screen.getByText('$199')).toBeInTheDocument();
  });

  it('renders footer', () => {
    render(<HomePage />);
    expect(screen.getByText(/ClawdBot. All rights reserved/)).toBeInTheDocument();
  });
});
