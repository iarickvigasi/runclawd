'use client';

/**
 * Blinking cursor element shown at the end of streaming text.
 * Uses CSS animation defined in globals.css.
 */
export function StreamingCursor() {
  return <span className="streaming-cursor" aria-hidden="true" />;
}
