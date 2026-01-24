// word/app/contact/page.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useWSClient } from "@/context/WSClientProvider";
import AudioChat from "@/components/chat/AudioChat";
import AudioMessage from "@/components/chat/AudioMessage";

type Role = "client" | "ia" | "admin";
interface Message {
  id: number;
  content: string | null;
  sender_role: Role;
  created_at: string;
  audio_url?: string | null;
}
interface PendingMessage {
  id: number;
  content: string | null;
  sender_role: "client";
  audio_url?: string | null;
  __pending: true;
}


export default function ContactPage() {
  const slug = process.env.NEXT_PUBLIC_BOUTIQUE_SLUG as string;
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false)
  const [pendingMessages, setPendingMessages] = useState<PendingMessage[]>([])

  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  
  const { addMessageListener } = useWSClient();

  // Écoute des messages WebSocket
  useEffect(() => {
    return addMessageListener((evt) => {
      if (evt.type !== "new_message") return;
      const msg = evt.data as Message;
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
      );
    });
  }, [addMessageListener]);

  // Chargement initial et vérification auth
  useEffect(() => {
    let mounted = true;

    const initializeChat = async () => {
      try {
        // Vérification auth
        const me = await fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, { 
          credentials: "include" 
        });
        if (!me.ok) {
          router.push(`/login-client`);
          return;
        }

        // Chargement historique
        const hist = await fetch(`/api/proxy/api/messages/client`, { 
          credentials: "include" 
        }).then((r) => r.json());
        
        if (mounted && Array.isArray(hist)) {
          setMessages(hist);
        }
      } catch (error) {
        console.error("Erreur initialisation chat:", error);
      }
    };

    initializeChat();

    return () => {
      mounted = false;
    };
  }, [slug, router]);

  // Scroll automatique
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fonction pour envoyer un message
  const sendMessage = async (messageData: { content?: string; audio_url?: string }) => {
    try {
      const body = { 
        content: messageData.content ?? "", 
        audio_url: messageData.audio_url ?? null 
      };    
      const res = await fetch(`/api/proxy/api/messages/client/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      
      if (!res.ok) {
        throw new Error(`Send failed: ${res.status}`);
      }
      
      const newMsg = await res.json() as Message;
      return newMsg;
    } catch (error) {
      console.error("Erreur envoi message:", error);
      return null;
    }
  };

  // Handler pour envoyer un message (utilisé par AudioChat)
const handleSendMessage = async (messageData: { content?: string; audio_url?: string }) => {
  if (sending) return; // empêche les doubles clics
  setSending(true);

  // Création d'un message temporaire pour l'affichage immédiat
  const tempMsg: PendingMessage  = {
    id: Date.now(), // id temporaire
    content: messageData.content ?? null,
    audio_url: messageData.audio_url ?? null,
    sender_role: "client",
    __pending: true,
  };

  setPendingMessages((prev) => [...prev, tempMsg]);
  if (messageData.content) setInput("");

  const newMsg = await sendMessage(messageData);

  // Retire le message temporaire et ajoute le vrai si l'envoi a réussi
  setPendingMessages((prev) => prev.filter((m) => m.id !== tempMsg.id));
  if (newMsg) {
  setMessages((prev) =>
    prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
  );
}


  setSending(false);
};


  // --- UI ---
  return (
    <div className="flex flex-col h-screen bg-white">
      {/* HEADER */}
      <div className="flex items-center gap-3 p-4 border-b border-gray-200 bg-white sticky top-0 z-20 shadow-sm">
        <button 
          onClick={() => router.push(`/`)}
          className="p-1 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-gray-700" />
        </button>
        <div className="flex-1">
          <h1 className="font-semibold text-lg text-gray-800">Messagerie</h1>
        </div>
      </div>

      {/* MESSAGES */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-white to-green-50">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500 text-center">
            <div>
              <p className="mb-2">Aucun message pour le moment.</p>
              <p className="text-sm">Commencez la conversation !</p>
            </div>
          </div>
        ) : (
          <AnimatePresence>
            {messages.map((msg) => {
  const isClient = msg.sender_role === "client";
  const isAudio = !!msg.audio_url;

  return (
    <motion.div
      key={msg.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className={`flex ${isClient ? "justify-end" : "justify-start"}`}
    >
      <div className="flex flex-col max-w-[75%] gap-1">
        <div
          className={`rounded-2xl px-4 py-3 shadow-sm ${
            isAudio
              ? isClient
                ? "bg-green-100 border border-green-200"
                : "bg-gray-100 border border-gray-200"
              : isClient
              ? "bg-green-200 border border-green-300"
              : "bg-gray-100 border border-gray-200"
          } ${pendingMessages.find(m => m.id === msg.id) ? "opacity-70" : ""}`}
        >
          {isAudio ? (
            <AudioMessage src={msg.audio_url!} />
          ) : (
            <p className="text-sm whitespace-pre-wrap break-words text-gray-900">
              {msg.content}
            </p>
          )}
          <div className="text-xs mt-1 opacity-70 text-right text-gray-600">
            {new Date(msg.created_at).toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            {pendingMessages.find(m => m.id === msg.id) && " • Envoi..."}
          </div>
        </div>
      </div>
    </motion.div>
  );
})}
{pendingMessages.map((msg) => (
  <motion.div
    key={msg.id}
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: 10 }}
    className="flex justify-end"
  >
    <div className="flex flex-col max-w-[75%] gap-1">
      <div className="rounded-2xl px-4 py-3 shadow-sm bg-green-200 border border-green-300 opacity-70">
        {msg.audio_url ? (
          <AudioMessage src={msg.audio_url} />
        ) : (
          <p className="text-sm whitespace-pre-wrap break-words text-gray-900">
            {msg.content}
          </p>
        )}
        <div className="text-xs mt-1 text-right text-gray-600">
          Envoi…
        </div>
      </div>
    </div>
  </motion.div>
))}

          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>

      {/* COMPOSANT AUDIO CHAT */}
      <AudioChat
        selectedClient="client" // Toujours le client courant dans cette page
        onSendMessage={handleSendMessage}
        input={input}
        setInput={setInput}
        sending={sending}
      />
    </div>
  );
}