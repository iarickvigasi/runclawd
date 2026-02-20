import { describe, expect, it } from 'vitest';
import { err, ok, type Result } from '../result.js';

describe('Result pattern', () => {
  describe('ok()', () => {
    it('returns a successful result with data', () => {
      const result = ok(42);

      expect(result).toEqual({ ok: true, data: 42 });
    });

    it('preserves complex data types', () => {
      const data = { name: 'test', items: [1, 2, 3] };
      const result = ok(data);

      expect(result).toEqual({ ok: true, data });
    });

    it('narrows correctly in discriminated union', () => {
      const result: Result<string> = ok('hello');

      if (result.ok) {
        // TypeScript should know result.data is string
        const value: string = result.data;
        expect(value).toBe('hello');
      } else {
        // Should not reach here
        expect.unreachable('Expected ok result');
      }
    });
  });

  describe('err()', () => {
    it('returns a failed result with error details', () => {
      const result = err('NOT_FOUND', 'Item not found');

      expect(result).toEqual({
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Item not found' },
      });
    });

    it('narrows correctly in discriminated union', () => {
      const result: Result<string> = err('FAIL', 'Something went wrong');

      if (!result.ok) {
        // TypeScript should know result.error exists
        const code: string = result.error.code;
        const message: string = result.error.message;
        expect(code).toBe('FAIL');
        expect(message).toBe('Something went wrong');
      } else {
        expect.unreachable('Expected err result');
      }
    });
  });

  describe('discriminated union narrowing', () => {
    it('correctly handles both branches', () => {
      function processResult(result: Result<number>): string {
        if (result.ok) {
          return `Value: ${result.data}`;
        }
        return `Error: ${result.error.code}`;
      }

      expect(processResult(ok(100))).toBe('Value: 100');
      expect(processResult(err('BAD', 'Bad input'))).toBe('Error: BAD');
    });
  });
});
