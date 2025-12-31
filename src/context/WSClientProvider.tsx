"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useCallback,
  useState,
} from "react";

type WSMessage = any;

type WSContextType = {
  subscribe: (cb: (msg: WSMessage) => void) => () => void;
  isConnected: boolean;
};

const WSContext = createContext<WSContextType | null>(null);

export function WSClientProvider({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const wsRef = useRef<WebSocket | null>(null);
  const listeners = useRef(new Set<(msg: WSMessage) => void>());
  const reconnectTimer = useRef<NodeJS.Timeout | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const isConnecting = useRef(false);

  const checkAuth = async (): Promise<boolean> => {
    try {
      const me = await fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, {
        credentials: "include",
      });
      return me.ok;
    } catch {
      return false;
    }
  };

  const connect = async () => {
    if (isConnecting.current) return;
    
    isConnecting.current = true;

    try {
      // Vérifier l'authentification d'abord
      const isAuthenticated = await checkAuth();
      
      if (!isAuthenticated) {
        console.log("[WS] Non authentifié, connexion différée");
        isConnecting.current = false;
        return;
      }

      // Récupérer l'URL WebSocket
      const res = await fetch(`/api/proxy/api/ws-url`, { 
        credentials: "include" 
      });
      
      if (!res.ok) {
        throw new Error("Impossible de récupérer l'URL WebSocket");
      }
      
      const { wsBase } = await res.json();
      const ws = new WebSocket(`${wsBase}/ws/client`);
      
      wsRef.current = ws;
      isConnecting.current = false;

      ws.onopen = () => {
        console.log("[WS] Connecté");
        setIsConnected(true);
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          listeners.current.forEach((cb) => cb(msg));
        } catch {
          console.warn("[WS] message invalide");
        }
      };

      ws.onclose = () => {
        console.log("[WS] Déconnecté");
        setIsConnected(false);
        wsRef.current = null;
        
        // Réessayer après un délai
        reconnectTimer.current = setTimeout(() => {
          connect();
        }, 2000);
      };

      ws.onerror = (error) => {
        console.error("[WS] Erreur WebSocket:", error);
        ws.close();
      };
    } catch (error) {
      console.error("[WS] Erreur de connexion:", error);
      isConnecting.current = false;
      setIsConnected(false);
      
      // Réessayer après un délai en cas d'erreur
      reconnectTimer.current = setTimeout(() => {
        connect();
      }, 5000);
    }
  };

  // Surveiller les changements d'authentification
  useEffect(() => {
    if (!slug) return;

    let intervalId: NodeJS.Timeout;
    
    const startConnectionCheck = () => {
      // Vérifier régulièrement l'authentification
      intervalId = setInterval(async () => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
          const isAuthenticated = await checkAuth();
          if (isAuthenticated) {
            connect();
          }
        }
      }, 30000); // Vérifier toutes les 3 secondes
    };

    // Vérifier immédiatement et démarrer la surveillance
    checkAuth().then((authenticated) => {
      if (authenticated) {
        connect();
      }
      startConnectionCheck();
    });

    return () => {
      if (intervalId) clearInterval(intervalId);
      wsRef.current?.close();
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    };
  }, [slug]);

  const subscribe = useCallback((cb: (msg: WSMessage) => void) => {
    listeners.current.add(cb);
    return () => listeners.current.delete(cb);
  }, []);

  return (
    <WSContext.Provider value={{ subscribe, isConnected }}>
      {children}
    </WSContext.Provider>
  );
}

export function useWSClient() {
  const ctx = useContext(WSContext);
  if (!ctx) {
    throw new Error("useWSClient doit être utilisé dans WSClientProvider");
  }
  return ctx;
}