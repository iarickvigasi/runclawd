import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatDistanceToNow } from '@/lib/format';

describe('formatDistanceToNow', () => {
  const NOW = new Date('2025-06-15T12:00:00.000Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "just now" for less than 60 seconds ago', () => {
    const date = new Date(NOW.getTime() - 30 * 1000); // 30 seconds ago
    expect(formatDistanceToNow(date)).toBe('just now');
  });

  it('returns "just now" at the 59-second boundary', () => {
    const date = new Date(NOW.getTime() - 59 * 1000);
    expect(formatDistanceToNow(date)).toBe('just now');
  });

  it('returns "1m ago" at exactly 60 seconds', () => {
    const date = new Date(NOW.getTime() - 60 * 1000);
    expect(formatDistanceToNow(date)).toBe('1m ago');
  });

  it('returns "Xm ago" for minutes less than 60', () => {
    const date = new Date(NOW.getTime() - 45 * 60 * 1000); // 45 minutes ago
    expect(formatDistanceToNow(date)).toBe('45m ago');
  });

  it('returns "59m ago" at the 59-minute boundary', () => {
    const date = new Date(NOW.getTime() - 59 * 60 * 1000);
    expect(formatDistanceToNow(date)).toBe('59m ago');
  });

  it('returns "1h ago" at exactly 60 minutes', () => {
    const date = new Date(NOW.getTime() - 60 * 60 * 1000);
    expect(formatDistanceToNow(date)).toBe('1h ago');
  });

  it('returns "23h ago" at the 23-hour boundary', () => {
    const date = new Date(NOW.getTime() - 23 * 60 * 60 * 1000);
    expect(formatDistanceToNow(date)).toBe('23h ago');
  });

  it('returns "1d ago" at exactly 24 hours', () => {
    const date = new Date(NOW.getTime() - 24 * 60 * 60 * 1000);
    expect(formatDistanceToNow(date)).toBe('1d ago');
  });

  it('returns "6d ago" at the 6-day boundary', () => {
    const date = new Date(NOW.getTime() - 6 * 24 * 60 * 60 * 1000);
    expect(formatDistanceToNow(date)).toBe('6d ago');
  });

  it('returns toLocaleDateString for 7 days or more', () => {
    const date = new Date(NOW.getTime() - 7 * 24 * 60 * 60 * 1000);
    expect(formatDistanceToNow(date)).toBe(date.toLocaleDateString());
  });

  it('returns toLocaleDateString for dates far in the past', () => {
    const date = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
    expect(formatDistanceToNow(date)).toBe(date.toLocaleDateString());
  });
});
