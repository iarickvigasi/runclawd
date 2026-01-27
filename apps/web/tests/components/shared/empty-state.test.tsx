import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { EmptyState } from '@/components/shared/empty-state';

describe('EmptyState', () => {
  it('renders title', () => {
    render(<EmptyState title="No items" description="Nothing here" />);
    expect(screen.getByText('No items')).toBeInTheDocument();
  });

  it('renders description', () => {
    render(<EmptyState title="Title" description="Some description text" />);
    expect(screen.getByText('Some description text')).toBeInTheDocument();
  });

  it('renders action when provided', () => {
    render(
      <EmptyState
        title="Title"
        description="Desc"
        action={<button>Click me</button>}
      />
    );
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('does not render action when not provided', () => {
    const { container } = render(<EmptyState title="Title" description="Desc" />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
});
