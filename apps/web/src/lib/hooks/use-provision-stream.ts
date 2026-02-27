'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { api } from '@/lib/api/client';
import type { ProvisioningProgress } from '@clawdbot/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

export function useProvisionStream(instanceId: string | null) {
  const { getToken } = useAuth();
  const [progress, setProgress] = useState<ProvisioningProgress | null>(null);
  const [connected, setConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanup = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    setConnected(false);
  }, []);

  const startPolling = useCallback(
    async (id: string) => {
      // Polling fallback: fetch every 3s
      const poll = async () => {
        try {
          const token = await getToken();
          if (!token) return;
          const response = await api.getProvisionStatus(id, token);
          if (response.data) {
            setProgress(response.data);
          }
        } catch {
          // ignore polling errors
        }
      };

      await poll(); // immediate first poll
      pollingRef.current = setInterval(poll, 3000);
    },
    [getToken]
  );

  useEffect(() => {
    if (!instanceId) return;

    let cancelled = false;

    const connect = async () => {
      const token = await getToken();
      if (!token || cancelled) return;

      const url = `${API_URL}/api/instances/${instanceId}/provision-stream?token=${token}`;

      try {
        const es = new EventSource(url);
        eventSourceRef.current = es;

        es.onopen = () => {
          if (!cancelled) setConnected(true);
        };

        es.onmessage = (event) => {
          if (cancelled) return;
          try {
            const data = JSON.parse(event.data) as ProvisioningProgress;
            setProgress(data);

            // Close on terminal states
            if (data.step === 'complete' || data.step === 'error') {
              es.close();
              setConnected(false);
            }
          } catch {
            // ignore parse errors
          }
        };

        es.onerror = () => {
          if (cancelled) return;
          // SSE failed, fall back to polling
          es.close();
          eventSourceRef.current = null;
          setConnected(false);
          startPolling(instanceId);
        };
      } catch {
        // EventSource constructor failed, fall back to polling
        if (!cancelled) {
          startPolling(instanceId);
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [instanceId, getToken, cleanup, startPolling]);

  return { progress, connected };
}
