'use client';

import { useCallback, useRef, useEffect } from 'react';

/**
 * Hook that auto-resizes a textarea element to fit its content.
 * Returns a ref to attach to the textarea and a resetHeight function.
 *
 * Max height capped at 200px (approximately 8 lines).
 */
export function useAutoResize(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, []);

  const resetHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  return { ref, resetHeight };
}
