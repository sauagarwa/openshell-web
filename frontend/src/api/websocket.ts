import { useState, useEffect, useRef, useCallback } from 'react';
import type { WsMessage, LogLine, Sandbox } from './types';

// ── Helpers ──────────────────────────────────────────────────────────────────

function getWsUrl(path: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}

function addAuthParam(url: string): string {
  const token = localStorage.getItem('openshell_auth_token');
  if (token) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}token=${encodeURIComponent(token)}`;
  }
  return url;
}

interface UseWsOptions {
  reconnect?: boolean;
  reconnectInterval?: number;
  maxRetries?: number;
}

function useWebSocket<T>(
  path: string | null,
  options: UseWsOptions = {},
) {
  const { reconnect = true, reconnectInterval = 3000, maxRetries = 10 } = options;
  const [messages, setMessages] = useState<T[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const mountedRef = useRef(true);

  const send = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!path) return;

    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      if (!mountedRef.current) return;

      const url = addAuthParam(getWsUrl(path!));
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setConnected(true);
        setError(null);
        retriesRef.current = 0;
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        try {
          const parsed = JSON.parse(event.data) as T;
          setMessages((prev) => [...prev, parsed]);
        } catch {
          // If not JSON, wrap as-is
          setMessages((prev) => [...prev, event.data as T]);
        }
      };

      ws.onerror = () => {
        if (!mountedRef.current) return;
        setError('WebSocket connection error');
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnected(false);
        wsRef.current = null;

        if (reconnect && retriesRef.current < maxRetries) {
          retriesRef.current += 1;
          reconnectTimer = setTimeout(connect, reconnectInterval);
        }
      };
    }

    connect();

    return () => {
      mountedRef.current = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [path, reconnect, reconnectInterval, maxRetries]);

  const clearMessages = useCallback(() => setMessages([]), []);

  return { messages, connected, error, send, clearMessages };
}

// ── Log Stream ───────────────────────────────────────────────────────────────

export interface UseLogStreamOptions extends UseWsOptions {
  follow?: boolean;
  level?: string;
  since?: string;
}

export function useLogStream(
  sandboxName: string | null,
  options: UseLogStreamOptions = {},
) {
  const { follow, level, since, ...wsOpts } = options;
  let path: string | null = null;

  if (sandboxName) {
    const params = new URLSearchParams();
    if (follow) params.set('follow', 'true');
    if (level) params.set('level', level);
    if (since) params.set('since', since);
    const qs = params.toString();
    path = `/ws/logs/${sandboxName}${qs ? `?${qs}` : ''}`;
  }

  return useWebSocket<WsMessage<LogLine>>(path, wsOpts);
}

// ── Exec Stream ──────────────────────────────────────────────────────────────

export function useExecStream(sandboxName: string | null) {
  const path = sandboxName ? `/ws/exec/${sandboxName}` : null;
  return useWebSocket<WsMessage<{ output?: string; exitCode?: number }>>(
    path,
    { reconnect: false },
  );
}

// ── Sandbox Watch ────────────────────────────────────────────────────────────

interface SandboxEvent {
  type: 'UPDATED' | 'DELETED' | 'STATUS_CHANGE';
  sandbox: Sandbox;
}

export function useSandboxWatch(sandboxName: string | null) {
  const path = sandboxName ? `/ws/watch/${sandboxName}` : null;
  const { messages, connected, error } = useWebSocket<WsMessage<SandboxEvent>>(
    path,
  );

  const latestSandbox =
    messages.length > 0
      ? messages[messages.length - 1]?.payload?.sandbox ?? null
      : null;

  const events = messages
    .map((m) => m.payload)
    .filter((p): p is SandboxEvent => !!p);

  return { sandbox: latestSandbox, events, connected, error };
}
