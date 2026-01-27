import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn', () => {
  it('merges multiple class strings', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('handles conditional classes via clsx syntax', () => {
    const isActive = true;
    const isDisabled = false;
    expect(cn('base', isActive && 'active', isDisabled && 'disabled')).toBe('base active');
  });

  it('resolves Tailwind conflicts by keeping the last value', () => {
    expect(cn('p-4', 'p-2')).toBe('p-2');
  });

  it('resolves complex Tailwind conflicts', () => {
    expect(cn('text-red-500', 'text-blue-700')).toBe('text-blue-700');
    expect(cn('mt-2 mb-4', 'mt-6')).toBe('mb-4 mt-6');
  });

  it('handles empty, null, and undefined inputs', () => {
    expect(cn('')).toBe('');
    expect(cn(null)).toBe('');
    expect(cn(undefined)).toBe('');
    expect(cn(null, undefined, '', 'valid-class')).toBe('valid-class');
  });

  it('handles arrays of classes', () => {
    expect(cn(['foo', 'bar'], 'baz')).toBe('foo bar baz');
  });

  it('handles object syntax for conditional classes', () => {
    expect(cn({ 'bg-red-500': true, 'text-white': true, hidden: false })).toBe(
      'bg-red-500 text-white'
    );
  });

  it('merges Tailwind conflicts across mixed input types', () => {
    expect(cn('px-4 py-2', { 'px-8': true }, ['py-6'])).toBe('px-8 py-6');
  });
});
