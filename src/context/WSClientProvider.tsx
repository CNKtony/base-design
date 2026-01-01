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
  const reconnectTryRef = useRef(0);
  const shouldReconnectRef = useRef(true);
  const mountedRef = useRef(true);

  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessageEvent | null>(null);

  const forceCloseUnauthorized = useCallback(() => {
    console.warn("[WSClientProvider] ❌ Unauthorized (401) — closing socket");
    shouldReconnectRef.current = false;

    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close(4001, "Unauthorized");
      wsRef.current = null;
    }

    setIsConnected(false);
  }, []);

// WSClientProvider.jsx - AJOUTER LES COOKIES
const connect = useCallback(async () => {
  try {
    const res = await fetch(`/api/proxy/api/ws-url`, {
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Failed to fetch ws-url");
    }

    const { wsBase } = await res.json();
    
    // 🔥 AJOUTER LES COOKIES AUX WEBSOCKETS
    const cookies = document.cookie;
    const url = `${wsBase}/ws/client`;
    
    // Si on a des cookies, les ajouter à l'URL
    const wsUrl = cookies ? `${url}?${new URLSearchParams({ 
      // Vous pourriez avoir besoin de passer un token spécifique
      // Exemple: token: getTokenFromCookies()
    }).toString()}` : url;

    console.log("[WSClientProvider] Connecting to:", wsUrl);

    if (!mountedRef.current) return;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    
    // ... reste du code

      ws.onopen = () => {
        reconnectTryRef.current = 0;
        setIsConnected(true);
        console.log("[WSClientProvider] ✅ connected:", slug);
      };

      ws.onmessage = (ev) => {
        setLastMessage(ev);

        // 🔐 Interception 401 backend
        try {
          const data = JSON.parse(ev.data);
          if (data?.code === 401 || data?.type === "unauthorized") {
            forceCloseUnauthorized();
            return;
          }
        } catch {
          // message non-JSON → normal
        }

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

        console.log("[WSClientProvider] closed:", ev.code, ev.reason);

        // ❌ pas de reconnexion si 401
        if (!shouldReconnectRef.current) return;

        if (mountedRef.current) {
          scheduleReconnect();
        }
      };

      ws.onerror = (err) => {
        console.error("[WSClientProvider] WebSocket error", err);
      };
    } catch (err) {
      console.error("[WSClientProvider] init error", err);
      if (mountedRef.current && shouldReconnectRef.current) {
        scheduleReconnect();
      }
    }
  }, [slug, forceCloseUnauthorized]);

  const scheduleReconnect = useCallback(() => {
    reconnectTryRef.current += 1;
    const attempt = reconnectTryRef.current;
    const delay = Math.min(30_000, 1000 * 2 ** (attempt - 1));

    console.log(
      `[WSClientProvider] 🔄 reconnect #${attempt} in ${delay}ms`
    );

    setTimeout(() => {
      if (mountedRef.current && shouldReconnectRef.current) {
        connect();
      }
    }, delay);
  }, [connect]);

  useEffect(() => {
    mountedRef.current = true;
    shouldReconnectRef.current = true;
    reconnectTryRef.current = 0;

    connect();

    return () => {
      mountedRef.current = false;
      shouldReconnectRef.current = false;

      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close(1000, "Unmount");
      }

      wsRef.current = null;
    };
  }, [connect]);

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
