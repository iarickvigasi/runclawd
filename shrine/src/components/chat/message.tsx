'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { CodeBlock } from './code-block';
import { StreamingCursor } from './streaming-cursor';

const styles = {
  message: {
    padding: '1.5rem 0',
    borderBottom: '1px solid var(--color-border)',
  },
  messageAssistant: {
    backgroundColor: 'var(--color-bg-secondary)',
  },
  content: {
    maxWidth: '768px',
    margin: '0 auto',
    padding: '0 1.5rem',
    lineHeight: 1.7,
  },
  userText: {
    margin: 0,
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-word' as const,
  },
};

interface MessageProps {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
}

/**
 * Single message component.
 *
 * User messages render as plain text.
 * Assistant messages render through ReactMarkdown with GFM and syntax highlighting.
 * During streaming, a blinking cursor appears after the content.
 */
const MessageComponent = React.memo(
  function Message({ role, content, isStreaming = false }: MessageProps) {
    return (
      <div
        className="message"
        style={{
          ...styles.message,
          ...(role === 'assistant' ? styles.messageAssistant : {}),
        }}
      >
        <div style={styles.content} className="message-content">
          {role === 'assistant' ? (
            <>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '');
                    if (match) {
                      return (
                        <CodeBlock language={match[1]}>
                          {String(children).replace(/\n$/, '')}
                        </CodeBlock>
                      );
                    }
                    return (
                      <code className="inline-code" {...props}>
                        {children}
                      </code>
                    );
                  },
                  // Remove wrapping <pre> since CodeBlock handles it
                  pre({ children }) {
                    return <>{children}</>;
                  },
                }}
              >
                {content}
              </ReactMarkdown>
              {isStreaming && <StreamingCursor />}
            </>
          ) : (
            <p style={styles.userText}>{content}</p>
          )}
        </div>
      </div>
    );
  },
  (prevProps, nextProps) => {
    // Only re-render if props actually changed
    // For completed messages, content won't change -- skip re-render
    return (
      prevProps.role === nextProps.role &&
      prevProps.content === nextProps.content &&
      prevProps.isStreaming === nextProps.isStreaming
    );
  },
);

export { MessageComponent as Message };
