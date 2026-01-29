'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import type { Terminal } from '@xterm/xterm';
import type { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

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

  useEffect(() => {
    let terminal: Terminal | null = null;
    let fitAddon: FitAddon | null = null;
    let ws: WebSocket | null = null;

    async function initTerminal() {
      // Dynamic import xterm
      const { Terminal } = await import('@xterm/xterm');
      const { FitAddon } = await import('@xterm/addon-fit');
      const { WebLinksAddon } = await import('@xterm/addon-web-links');

      if (!terminalRef.current) return;

      terminal = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        theme: {
          background: '#1a1a1a',
          foreground: '#d4d4d4',
          cursor: '#d4d4d4',
        },
      });

      fitAddon = new FitAddon();
      terminal.loadAddon(fitAddon);
      terminal.loadAddon(new WebLinksAddon());

      terminal.open(terminalRef.current);
      fitAddon.fit();

      // Capture references for closures
      const term = terminal;
      const fit = fitAddon;

      // Handle window resize
      const handleResize = () => {
        fit.fit();
      };
      window.addEventListener('resize', handleResize);

      // Connect to WebSocket
      const _token = await getToken(); // Token available for future auth implementation
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      const wsHost = apiUrl ? new URL(apiUrl).host : window.location.host;
      const wsUrl = `${wsProtocol}//${wsHost}/api/terminal/${instanceId}`;

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        setStatus('connected');
        term.write('\r\nConnected to instance.\r\n\r\n');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'connected') {
            return;
          }
          if (data.type === 'disconnected') {
            setStatus('disconnected');
            term.write('\r\n\r\nDisconnected from instance.\r\n');
            return;
          }
          if (data.type === 'error') {
            setStatus('error');
            setErrorMessage(data.message);
            term.write(`\r\n\r\nError: ${data.message}\r\n`);
            return;
          }
          if (data.type === 'idle_timeout') {
            setStatus('disconnected');
            term.write('\r\n\r\nSession closed due to inactivity.\r\n');
            return;
          }
        } catch {
          // Not JSON, treat as terminal data
          term.write(event.data);
        }
      };

      ws.onerror = () => {
        setStatus('error');
        setErrorMessage('Connection error');
        term.write('\r\n\r\nConnection error.\r\n');
      };

      ws.onclose = () => {
        if (statusRef.current === 'connected') {
          setStatus('disconnected');
          term.write('\r\n\r\nConnection closed.\r\n');
        }
      };

      // Send terminal input to WebSocket
      term.onData((data: string) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(data);
        }
      });

      // Cleanup
      return () => {
        window.removeEventListener('resize', handleResize);
        if (ws) {
          ws.close();
        }
        term.dispose();
      };
    }

    const cleanup = initTerminal();

    return () => {
      cleanup.then((fn) => fn?.());
    };
  }, [instanceId, getToken]);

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
