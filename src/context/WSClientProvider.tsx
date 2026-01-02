// word/src/context/WSClientProvider.tsx
"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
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
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Set<MessageListener>>(new Set());

  const mountedRef = useRef(true);
  const shouldReconnectRef = useRef(true);
  const reconnectTryRef = useRef(0);
  const isAuthorizedRef = useRef<boolean | null>(null); // 🔑 clé du système

  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessageEvent | null>(null);

  // ✅ CHECK AUTH — UNE SEULE FOIS
  const checkAuth = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(
        `/api/proxy/api/clients/auth/me?slug=${slug}`,
        { credentials: "include" }
      );
      return res.ok;
    } catch {
      return false;
    }
  }, [slug]);

  const forceCloseUnauthorized = useCallback(() => {
    console.warn("[WS] ❌ Unauthorized — stop reconnect");
    shouldReconnectRef.current = false;

    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close(4001, "Unauthorized");
      wsRef.current = null;
    }

    setIsConnected(false);
  }, []);

  const connect = useCallback(async () => {
    if (isAuthorizedRef.current === false) {
      return;
    }

    try {
      const res = await fetch(`/api/proxy/api/ws-url`, {
        credentials: "include",
      });

      if (!res.ok) throw new Error("ws-url failed");

      const { wsBase } = await res.json();
      const ws = new WebSocket(`${wsBase}/ws/client`);

      if (!mountedRef.current) return;

      wsRef.current = ws;

      ws.onopen = () => {
        reconnectTryRef.current = 0;
        setIsConnected(true);
        console.log("[WS] ✅ connected:", slug);
      };

      ws.onmessage = (ev) => {
        setLastMessage(ev);

        // 🔐 backend unauthorized signal
        try {
          const data = JSON.parse(ev.data);
          if (data?.code === 401 || data?.type === "unauthorized") {
            forceCloseUnauthorized();
            return;
          }
        } catch {
          // non JSON → ok
        }

        listenersRef.current.forEach((fn) => fn(ev));
      };

      ws.onclose = (ev) => {
        wsRef.current = null;
        setIsConnected(false);

        if (!shouldReconnectRef.current || !mountedRef.current) return;

        scheduleReconnect();
      };

      ws.onerror = (err) => {
        console.error("[WS] error", err);
      };
    } catch (err) {
      console.error("[WS] init error", err);
      if (mountedRef.current && shouldReconnectRef.current) {
        scheduleReconnect();
      }
    }
  }, [slug, forceCloseUnauthorized]);

  const scheduleReconnect = useCallback(() => {
    reconnectTryRef.current += 1;
    const attempt = reconnectTryRef.current;
    const delay = Math.min(30_000, 1000 * 2 ** (attempt - 1));

    console.log(`[WS] 🔄 reconnect #${attempt} in ${delay}ms`);

    setTimeout(() => {
      if (mountedRef.current && shouldReconnectRef.current) {
        connect();
      }
    }, delay);
  }, [connect]);

  // 🚀 MOUNT = CHECK AUTH UNE FOIS
  useEffect(() => {
    mountedRef.current = true;
    shouldReconnectRef.current = true;
    reconnectTryRef.current = 0;

    (async () => {
      const ok = await checkAuth();
      isAuthorizedRef.current = ok;

      if (!ok) {
        console.log("[WS] 🚫 not authenticated — no socket");
        return;
      }

      connect();
    })();

    return () => {
      mountedRef.current = false;
      shouldReconnectRef.current = false;

      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close(1000, "Unmount");
      }

      wsRef.current = null;
    };
  }, [checkAuth, connect]);

  const send = useCallback((data: string | Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    ws.send(typeof data === "string" ? data : JSON.stringify(data));
  }, []);

  const addMessageListener = useCallback((fn: MessageListener) => {
    listenersRef.current.add(fn);
    return () => listenersRef.current.delete(fn);
  }, []);

  return (
    <WSContext.Provider
      value={{
        ws: wsRef.current,
        isConnected,
        send,
        addMessageListener,
        lastMessage,
      }}
    >
      {children}
    </WSContext.Provider>
  );
}

export function useWSClient() {
  const ctx = useContext(WSContext);
  if (!ctx) {
    throw new Error("useWSClient must be used inside WSClientProvider");
  }
  return ctx;
}
