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
import { WSEvent } from "@/lib/ws/types";
import { safeParseWSEvent } from "@/lib/ws/utils";

type MessageListener = (evt: WSEvent) => void;

type WSContextValue = {
  ws: WebSocket | null;
  isConnected: boolean;
  send: (data: string | Record<string, unknown>) => void;
  addMessageListener: (fn: MessageListener) => () => void;
};

const WSContext = createContext<WSContextValue | undefined>(undefined);

const SLUG = process.env.NEXT_PUBLIC_BOUTIQUE_SLUG as string;

export function WSClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Set<MessageListener>>(new Set());

  const mountedRef = useRef(true);
  const shouldReconnectRef = useRef(true);
  const reconnectTryRef = useRef(0);
  const isAuthorizedRef = useRef<boolean | null>(null);

  const [isConnected, setIsConnected] = useState(false);

  /* ───────── AUTH CHECK (ONCE) ───────── */
  const checkAuth = useCallback(async (): Promise<boolean> => {
    if (!SLUG) return false;

    try {
      const res = await fetch(
        `/api/proxy/api/clients/auth/me?slug=${SLUG}`,
        { credentials: "include" }
      );
      return res.ok;
    } catch {
      return false;
    }
  }, []);

  /* ───────── FORCE CLOSE UNAUTHORIZED ───────── */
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

  /* ───────── RECONNECT STRATEGY ───────── */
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
  }, []);

  /* ───────── CONNECT ───────── */
  const connect = useCallback(async () => {
    if (!SLUG || isAuthorizedRef.current === false) return;

    try {
      const res = await fetch(`/api/proxy/api/ws-url/client`, {
        credentials: "include",
      });

      if (!res.ok) throw new Error("ws-url failed");

      const { wsBase, wsToken } = await res.json();
      const ws = new WebSocket(`${wsBase}/ws/client?token=${wsToken}`);

      if (!mountedRef.current) return;

      wsRef.current = ws;

      ws.onopen = () => {
        reconnectTryRef.current = 0;
        setIsConnected(true);
        console.log("[WS] ✅ connected:", SLUG);
      };

      ws.onmessage = (ev) => {
        const evt = safeParseWSEvent(ev.data);
        if (!evt) return;

        if (evt.type === "unauthorized") {
          forceCloseUnauthorized();
          return;
        }

        listenersRef.current.forEach((fn) => {
          try {
            fn(evt);
          } catch (e) {
            console.error("[WS] listener error", e);
          }
        });
      };

      ws.onclose = () => {
        wsRef.current = null;
        setIsConnected(false);

        if (!mountedRef.current || !shouldReconnectRef.current) return;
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
  }, [forceCloseUnauthorized, scheduleReconnect]);

  /* ───────── LIFECYCLE ───────── */
  useEffect(() => {
    mountedRef.current = true;
    shouldReconnectRef.current = true;
    reconnectTryRef.current = 0;

    if (!SLUG) return;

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

  /* ───────── API ───────── */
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
      }}
    >
      {children}
    </WSContext.Provider>
  );
}

/* ───────── HOOK ───────── */
export function useWSClient() {
  const ctx = useContext(WSContext);
  if (!ctx) {
    throw new Error("useWSClient must be used inside WSClientProvider");
  }
  return ctx;
}
