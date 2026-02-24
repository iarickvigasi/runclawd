'use client';

import { useEffect, useRef, useCallback } from 'react';
import { GatewayClient } from '@/lib/gateway-client';
import { useChatStore } from '@/lib/store';
import type { ConnectionStatus } from '@/lib/gateway-types';

/**
 * React hook that creates and manages a single GatewayClient instance.
 *
 * Connects to the Shrine's WebSocket proxy at /api/ws on mount.
 * Handles reconnection state and clean disconnect on unmount.
 * Uses a ref to prevent double-connection in React strict mode.
 */
export function useGateway() {
  const clientRef = useRef<GatewayClient | null>(null);
  const connectedRef = useRef(false);
  const setConnectionStatus = useChatStore((state) => state.setConnectionStatus);
  const setError = useChatStore((state) => state.setError);

  const getClient = useCallback((): GatewayClient | null => {
    return clientRef.current;
  }, []);

  useEffect(() => {
    // Prevent double-connection in React strict mode
    if (connectedRef.current) return;
    connectedRef.current = true;

    const client = new GatewayClient();
    clientRef.current = client;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/ws`;

    setConnectionStatus('connecting');

    client.connect(wsUrl).then(
      () => {
        setConnectionStatus('connected');
      },
      () => {
        setConnectionStatus('error');
        setError('Failed to connect to gateway');
      },
    );

    return () => {
      connectedRef.current = false;
      client.disconnect();
      clientRef.current = null;
      setConnectionStatus('disconnected');
    };
  }, [setConnectionStatus, setError]);

  return {
    getClient,
    client: clientRef.current,
  };
}
