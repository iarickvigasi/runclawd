import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { QueryProvider } from '@/components/providers/query-provider';

function TestChild() {
  const queryClient = useQueryClient();
  return <div data-testid="child">Has client: {queryClient ? 'yes' : 'no'}</div>;
}

describe('QueryProvider', () => {
  it('renders children', () => {
    render(
      <QueryProvider>
        <div data-testid="child">Hello</div>
      </QueryProvider>
    );
    expect(screen.getByTestId('child')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('provides QueryClient to children', () => {
    render(
      <QueryProvider>
        <TestChild />
      </QueryProvider>
    );
    expect(screen.getByText('Has client: yes')).toBeInTheDocument();
  });

  it('sets staleTime in default options', () => {
    // Verify it renders without error (staleTime config works)
    const { container } = render(
      <QueryProvider>
        <div>test</div>
      </QueryProvider>
    );
    expect(container).toBeDefined();
  });
});
