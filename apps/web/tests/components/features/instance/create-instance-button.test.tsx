import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { CreateInstanceButton } from '@/components/features/instance/create-instance-button';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

describe('CreateInstanceButton', () => {
  it('renders Create Instance button', () => {
    renderWithQuery(<CreateInstanceButton />);
    expect(screen.getByText('Create Instance')).toBeInTheDocument();
  });

  it('opens dialog on click', () => {
    renderWithQuery(<CreateInstanceButton />);
    fireEvent.click(screen.getByText('Create Instance'));
    expect(screen.getByText('Choose a Plan')).toBeInTheDocument();
  });

  it('renders all plan names in dialog', () => {
    renderWithQuery(<CreateInstanceButton />);
    fireEvent.click(screen.getByText('Create Instance'));

    expect(screen.getByText('Starter')).toBeInTheDocument();
    expect(screen.getByText('Pro')).toBeInTheDocument();
    expect(screen.getByText('Enterprise')).toBeInTheDocument();
  });

  it('renders plan prices', () => {
    renderWithQuery(<CreateInstanceButton />);
    fireEvent.click(screen.getByText('Create Instance'));

    expect(screen.getByText('$29')).toBeInTheDocument();
    expect(screen.getByText('$79')).toBeInTheDocument();
    expect(screen.getByText('$199')).toBeInTheDocument();
  });

  it('renders plan descriptions', () => {
    renderWithQuery(<CreateInstanceButton />);
    fireEvent.click(screen.getByText('Create Instance'));

    expect(screen.getByText('Select the plan that best fits your needs.')).toBeInTheDocument();
  });

  it('shows Select buttons for each plan', () => {
    renderWithQuery(<CreateInstanceButton />);
    fireEvent.click(screen.getByText('Create Instance'));

    const selectButtons = screen.getAllByText('Select');
    expect(selectButtons.length).toBe(3);
  });

  it('renders plan features', () => {
    renderWithQuery(<CreateInstanceButton />);
    fireEvent.click(screen.getByText('Create Instance'));

    expect(screen.getByText('2 vCPU cores')).toBeInTheDocument();
  });
});
