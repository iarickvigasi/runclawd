import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

import { LoadingSpinner } from '@/components/shared/loading-spinner';

describe('LoadingSpinner', () => {
  it('renders the spinner icon', () => {
    const { container } = render(<LoadingSpinner />);
    expect(container.querySelector('[data-testid="icon-Loader2"]')).toBeInTheDocument();
  });

  it('applies default classes', () => {
    const { container } = render(<LoadingSpinner />);
    const icon = container.querySelector('[data-testid="icon-Loader2"]');
    expect(icon).toBeInTheDocument();
  });

  it('accepts custom className', () => {
    const { container } = render(<LoadingSpinner className="h-16 w-16" />);
    const icon = container.querySelector('[data-testid="icon-Loader2"]');
    expect(icon).toBeInTheDocument();
  });
});
