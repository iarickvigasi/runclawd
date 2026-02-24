'use client';

import { useState, useCallback, useEffect, useRef, type KeyboardEvent } from 'react';
import { useAutoResize } from '@/hooks/use-auto-resize';

const styles = {
  container: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '0.5rem',
    maxWidth: '768px',
    margin: '0 auto',
    padding: '0.75rem 1.5rem 1.5rem',
    width: '100%',
  },
  inputWrapper: {
    flex: 1,
    display: 'flex',
    alignItems: 'flex-end',
    backgroundColor: 'var(--color-input-bg)',
    border: '1px solid var(--color-input-border)',
    borderRadius: '12px',
    padding: '0.5rem 0.75rem',
    transition: 'border-color 0.15s ease',
  },
  textarea: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    resize: 'none' as const,
    fontSize: '1rem',
    lineHeight: 1.5,
    color: 'var(--color-text)',
    fontFamily: 'inherit',
    maxHeight: '200px',
  },
  sendButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-accent-text)',
    border: 'none',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'opacity 0.15s ease',
  },
  sendButtonDisabled: {
    opacity: 0.4,
    cursor: 'default',
  },
  stopButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-accent-text)',
    border: 'none',
    cursor: 'pointer',
    flexShrink: 0,
  },
};

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 19V5M5 12l7-7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor" />
    </svg>
  );
}

interface ChatInputProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

/**
 * Auto-expanding textarea with Enter to send and Shift+Enter for newline.
 * Shows send button normally, stop button during streaming.
 */
export function ChatInput({ onSend, onStop, isStreaming, disabled = false }: ChatInputProps) {
  const [value, setValue] = useState('');
  const { ref: textareaRef, resetHeight } = useAutoResize(value);
  const focusRef = useRef(false);

  // Focus textarea on mount
  useEffect(() => {
    if (!focusRef.current) {
      focusRef.current = true;
      textareaRef.current?.focus();
    }
  }, []); // biome-ignore lint/correctness/useExhaustiveDependencies: focus only on mount

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || isStreaming || disabled) return;
    onSend(trimmed);
    setValue('');
    resetHeight();
    // Re-focus after sending
    setTimeout(() => textareaRef.current?.focus(), 0);
  }, [value, isStreaming, disabled, onSend, resetHeight]); // biome-ignore lint/correctness/useExhaustiveDependencies: textareaRef is stable

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const canSend = value.trim().length > 0 && !isStreaming && !disabled;

  return (
    <div className="chat-input-area">
      <div style={styles.container}>
        <div style={styles.inputWrapper} className="chat-input-wrapper">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message your Shikigami..."
            rows={1}
            disabled={disabled}
            style={styles.textarea}
            className="chat-textarea"
          />
        </div>
        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            style={styles.stopButton}
            aria-label="Stop generation"
          >
            <StopIcon />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSend}
            disabled={!canSend}
            style={{
              ...styles.sendButton,
              ...(!canSend ? styles.sendButtonDisabled : {}),
            }}
            aria-label="Send message"
          >
            <SendIcon />
          </button>
        )}
      </div>
    </div>
  );
}
