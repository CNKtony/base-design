// word/src/context/WSClientProvider.tsx
"use client";

import React, { 
  createContext, 
  useContext, 
  useEffect, 
  useRef, 
  useState,
  useCallback
} from "react";

type WSMessageEvent = MessageEvent;
type MessageListener = (evt: WSMessageEvent) => void;

type WSContextValue = {
  ws: WebSocket | null;
  isConnected: boolean;
  send: (data: string | Record<string, unknown>) => void;
  addMessageListener: (fn: MessageListener) => () => void;
  lastMessage: WSMessageEvent | null;
};

const WSContext = createContext<WSContextValue | undefined>(undefined);

export function WSClientProvider({ 
  slug, 
  children 
}: { 
  slug: string;
  children: React.ReactNode;
}) {
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Set<MessageListener>>(new Set());
  const reconnectTryRef = useRef(0);
  const shouldReconnectRef = useRef(true);
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessageEvent | null>(null);
  const mountedRef = useRef(true);

  const connect = useCallback(async () => {
    try {
      // get dynamic ws base (http vs https -> ws/wss)
      const res = await fetch(`/api/proxy/api/ws-url`, { 
        credentials: "include" 
      });
      const { wsBase } = await res.json();
      const url = `${wsBase}/ws/client`;

      if (!mountedRef.current) return;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectTryRef.current = 0;
        setIsConnected(true);
        console.log("[WSClientProvider] connected for slug:", slug);
      };

      ws.onmessage = (ev) => {
        setLastMessage(ev);
        // dispatch to any registered listener
        listenersRef.current.forEach((fn) => {
          try {
            fn(ev);
          } catch (err) {
            console.error("[WSClientProvider] listener error", err);
          }
        });
      };

      ws.onclose = (ev) => {
        wsRef.current = null;
        setIsConnected(false);
        console.log("[WSClientProvider] closed", ev.reason);
        if (shouldReconnectRef.current && mountedRef.current) {
          scheduleReconnect();
        }
      };

      ws.onerror = (error) => {
        console.error("[WSClientProvider] WebSocket error:", error);
      };

    } catch (err) {
      console.error("[WSClientProvider] init error", err);
      if (mountedRef.current) scheduleReconnect();
    }
  }, [slug]);

  const scheduleReconnect = useCallback(() => {
    reconnectTryRef.current += 1;
    const attempt = reconnectTryRef.current;
    // exponential backoff: 1s, 2s, 4s, 8s ... capped at 30s
    const delay = Math.min(30000, 1000 * Math.pow(2, Math.max(0, attempt - 1)));
    console.log(`[WSClientProvider] reconnect attempt #${attempt} in ${delay}ms`);
    setTimeout(() => {
      if (mountedRef.current && shouldReconnectRef.current) connect();
    }, delay);
  }, [connect]);

  useEffect(() => {
    mountedRef.current = true;
    shouldReconnectRef.current = true;
    reconnectTryRef.current = 0;

    // Connecter immédiatement
    connect();

    return () => {
      mountedRef.current = false;
      shouldReconnectRef.current = false;
      
      // Nettoyer proprement
      try {
        if (wsRef.current) {
          wsRef.current.onclose = null; // Éviter les reconnexions automatiques
          wsRef.current.close(1000, "Component unmount");
        }
      } catch {
        /* noop */
      }
      wsRef.current = null;
    };
  }, [connect]);

  const send = useCallback((data: string | Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.warn("[WSClientProvider] send failed — socket not open");
      return;
    }
    const payload = typeof data === "string" ? data : JSON.stringify(data);
    ws.send(payload);
  }, []);

  const addMessageListener = useCallback((fn: MessageListener) => {
    listenersRef.current.add(fn);
    return () => listenersRef.current.delete(fn);
  }, []);

  const value: WSContextValue = {
    ws: wsRef.current,
    isConnected,
    send,
    addMessageListener,
    lastMessage,
  };

  return <WSContext.Provider value={value}>{children}</WSContext.Provider>;
}

export function useWSClient() {
  const ctx = useContext(WSContext);
  if (!ctx) throw new Error("useWSClient must be used inside a WSClientProvider");
  return ctx;
}