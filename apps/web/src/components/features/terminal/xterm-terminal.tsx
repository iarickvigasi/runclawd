'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import type { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import posthog from 'posthog-js';

interface XTermTerminalProps {
  instanceId: string;
}

export function XTermTerminal({ instanceId }: XTermTerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>(
    'connecting'
  );
  const statusRef = useRef(status);
  statusRef.current = status;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { getToken } = useAuth();

  // Store getToken in ref to avoid re-running effect when auth state changes
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  // Refs for resources that need cleanup — accessible even before async init completes
  const wsRef = useRef<WebSocket | null>(null);
  const termObjRef = useRef<Terminal | null>(null);
  const resizeHandlerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let aborted = false;

    async function initTerminal() {
      const { Terminal } = await import('@xterm/xterm');
      const { FitAddon } = await import('@xterm/addon-fit');
      const { WebLinksAddon } = await import('@xterm/addon-web-links');

      if (aborted || !terminalRef.current) return;

      const terminal = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        theme: {
          background: '#1a1a1a',
          foreground: '#d4d4d4',
          cursor: '#d4d4d4',
        },
      });
      termObjRef.current = terminal;

      const fitAddon = new FitAddon();
      terminal.loadAddon(fitAddon);
      terminal.loadAddon(new WebLinksAddon());

      terminal.open(terminalRef.current);

      // Delay fit() to next frame so the container has layout dimensions
      requestAnimationFrame(() => {
        if (!aborted) {
          try {
            fitAddon.fit();
          } catch {
            /* Container may not have dimensions yet */
          }
        }
      });

      const handleResize = () => {
        try {
          fitAddon.fit();
        } catch {
          /* Ignore fit errors during resize */
        }
      };
      window.addEventListener('resize', handleResize);
      resizeHandlerRef.current = handleResize;

      terminal.onResize(({ cols, rows }: { cols: number; rows: number }) => {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'resize', cols, rows }));
        }
      });

      if (aborted) return;

      const _token = await getTokenRef.current();

      if (aborted) return;

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      const wsHost = apiUrl ? new URL(apiUrl).host : window.location.host;
      const wsUrl = `${wsProtocol}//${wsHost}/api/terminal/${instanceId}`;

      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      if (aborted) {
        ws.close();
        return;
      }

      ws.onopen = () => {
        if (aborted) {
          ws.close();
          return;
        }
        setStatus('connected');
        terminal.write('\r\nConnected to instance.\r\n\r\n');
        const dims = fitAddon.proposeDimensions();
        if (dims) {
          ws.send(JSON.stringify({ type: 'resize', cols: dims.cols, rows: dims.rows }));
        }
        // Track terminal connection success
        posthog.capture('terminal_connected', {
          instance_id: instanceId,
        });
      };

      ws.onmessage = (event) => {
        // Binary data from SSH stream → write directly to terminal
        if (event.data instanceof ArrayBuffer) {
          terminal.write(new Uint8Array(event.data));
          return;
        }

        // String data — JSON control messages
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'connected') return;
          if (data.type === 'disconnected') {
            setStatus('disconnected');
            terminal.write('\r\n\r\nDisconnected from instance.\r\n');
            return;
          }
          if (data.type === 'error') {
            setStatus('error');
            setErrorMessage(data.message);
            terminal.write(`\r\n\r\nError: ${data.message}\r\n`);
            // Track terminal error from server
            posthog.capture('terminal_error', {
              instance_id: instanceId,
              error_type: 'server_error',
              error_message: data.message,
            });
            return;
          }
          if (data.type === 'idle_timeout') {
            setStatus('disconnected');
            terminal.write('\r\n\r\nSession closed due to inactivity.\r\n');
            return;
          }
        } catch {
          terminal.write(event.data);
        }
      };

      ws.onerror = () => {
        if (aborted) return;
        setStatus('error');
        setErrorMessage('Connection error');
        terminal.write('\r\n\r\nConnection error.\r\n');
        // Track terminal connection error
        posthog.capture('terminal_error', {
          instance_id: instanceId,
          error_type: 'connection_error',
          error_message: 'Connection error',
        });
      };

      ws.onclose = () => {
        if (aborted) return;
        if (statusRef.current === 'connected') {
          setStatus('disconnected');
          terminal.write('\r\n\r\nConnection closed.\r\n');
        }
      };

      terminal.onData((data: string) => {
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });
    }

    initTerminal();

    return () => {
      aborted = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (termObjRef.current) {
        termObjRef.current.dispose();
        termObjRef.current = null;
      }
      if (resizeHandlerRef.current) {
        window.removeEventListener('resize', resizeHandlerRef.current);
        resizeHandlerRef.current = null;
      }
    };
  }, [instanceId]);

  return (
    <div className="relative h-full w-full">
      <div ref={terminalRef} className="h-full w-full" />
      {status === 'connecting' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <p className="text-white">Connecting...</p>
        </div>
      )}
      {status === 'error' && errorMessage && (
        <div className="absolute bottom-4 left-4 right-4 rounded bg-red-500/90 px-4 py-2 text-white">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
