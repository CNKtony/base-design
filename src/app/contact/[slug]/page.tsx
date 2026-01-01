// src/app/contact/[slug]/page.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Mic, Pause, Send, X } from "lucide-react";
import { useWSClient } from "@/context/WSClientProvider";

type Role = "client" | "ia" | "admin";
interface Message {
  id: number;
  content: string | null;
  sender_role: Role;
  created_at: string;
  audio_url?: string | null;
}

export default function ContactPage() {
  const { slug } = useParams() as { slug: string };
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const { addMessageListener, isConnected } = useWSClient();


  useEffect(() => {
    // Écouter les messages WebSocket
    const unsubscribe = addMessageListener((evt) => {
      try {
        const data = JSON.parse(evt.data);
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === data.id);
          return exists ? prev : [...prev, data];
        });
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    });

    return unsubscribe;
  }, [addMessageListener]);

  // --- Chargement initial et WebSocket ---
  useEffect(() => {
    let mounted = true;

    const initializeChat = async () => {
      try {
        // Vérification auth
        const me = await fetch(`/api/proxy/api/clients/auth/me?slug=${slug}`, { 
          credentials: "include" 
        });
        if (!me.ok) {
          router.push(`/boutique/${slug}/login-client`);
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
      stopAndCleanupStream();
    };
  }, [slug, router]);

  // --- Scroll automatique ---
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- Ajustement automatique de la hauteur du textarea ---
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  // --- Gestion du timer ---
  const startTimer = () => {
    setRecordSeconds(0);
    timerRef.current = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // --- Gestion de l'audio ---
  const pickSupportedMime = () => {
    const candidates = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mpeg"];
    for (const c of candidates) if (MediaRecorder.isTypeSupported(c)) return c;
    return "audio/webm";
  };

  const startRecording = async () => {
    if (isRecording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        } 
      });
      streamRef.current = stream;
      const mime = pickSupportedMime();
      const mr = new MediaRecorder(stream, { mimeType: mime });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mime });
        setPreviewUrl(URL.createObjectURL(blob));
      };

      mr.start(100);
      setIsRecording(true);
      startTimer();
    } catch (error) {
      console.error("Erreur enregistrement:", error);
      alert("Impossible d'accéder au micro. Vérifiez les permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      stopTimer();
      setIsRecording(false);
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    stopTimer();
    cleanupStream();
    setPreviewUrl(null);
    setRecordSeconds(0);
    setIsRecording(false);
  };

  const cleanupStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
      });
      streamRef.current = null;
    }
  };

  const stopAndCleanupStream = () => {
    stopTimer();
    cleanupStream();
    setPreviewUrl(null);
    setRecordSeconds(0);
    setIsRecording(false);
  };

  const blobToFile = (blob: Blob) => {
    const mime = blob.type || "audio/webm";
    const ext = mime.includes("ogg") ? ".ogg" : mime.includes("mpeg") ? ".mp3" : ".webm";
    return new File([blob], `voice${ext}`, { type: mime });
  };

  const uploadBlob = async (blob: Blob) => {
    try {
      const file = blobToFile(blob);
      const form = new FormData();
      form.append("file", file);
      
      const res = await fetch(`/api/proxy/api/messages/upload/audio`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
      
      if (!res.ok) {
        throw new Error(`Upload failed: ${res.status}`);
      }
      
      const json = await res.json();
      return json.url as string;
    } catch (error) {
      console.error("Erreur upload audio:", error);
      return null;
    }
  };

  const sendMessage = async (content: string | null, audioUrl: string | null) => {
    try {
      const body = { 
        content: content ?? "", 
        audio_url: audioUrl ?? null 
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
      
      return await res.json() as Message;
    } catch (error) {
      console.error("Erreur envoi message:", error);
      return null;
    }
  };

  const handleSend = async () => {
    // Envoi audio
    if (previewUrl && chunksRef.current.length > 0) {
      const mime = pickSupportedMime();
      const blob = new Blob(chunksRef.current, { type: mime });
      
      const uploadedUrl = await uploadBlob(blob);
      if (!uploadedUrl) {
        alert("Échec de l'upload audio");
        return;
      }
      
      const newMsg = await sendMessage("", uploadedUrl);
      if (newMsg) {
        // Ne pas ajouter directement au state - laisser le WebSocket gérer
        setPreviewUrl(null);
        cleanupStream();
        setRecordSeconds(0);
        chunksRef.current = [];
      }
      return;
    }

    // Envoi texte
    if (!input.trim()) return;
    
    const newMsg = await sendMessage(input.trim(), null);
    if (newMsg) {
      // Ne pas ajouter directement au state - laisser le WebSocket gérer
      setInput("");
      // Reset la hauteur du textarea
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const fmtTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60)
      .toString()
      .padStart(2, "0")}`;

  // --- UI ---
  return (
    <div className="flex flex-col h-screen bg-white">
      {/* HEADER */}
      <div className="flex items-center gap-3 p-4 border-b border-gray-200 bg-white sticky top-0 z-20 shadow-sm">
        <button 
          onClick={() => router.push(`/boutique/${slug}`)}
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
                  key={`${msg.id}-${msg.created_at}-${msg.content}`}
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
                      }`}
                    >
                      {isAudio ? (
                        <audio 
                          controls 
                          src={msg.audio_url ?? undefined} 
                          className="w-48 h-8 rounded-md"
                          onPlay={(e) => {
          // Pause tous les autres éléments audio quand celui-ci est joué
          document.querySelectorAll('audio').forEach(audio => {
            if (audio !== e.currentTarget) {
              audio.pause();
            }
          });
        }}
                        />
                      ) : (
                        <p className="text-sm whitespace-pre-wrap break-words text-gray-900">
                          {msg.content}
                        </p>
                      )}
                      <div className="text-xs mt-1 opacity-70 text-right text-gray-600">
                        {new Date(msg.created_at).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ZONE D'ENTRÉE */}
      <div className="border-t border-gray-200 bg-white p-3 flex flex-col gap-3 sticky bottom-0 shadow-inner">
        <AnimatePresence mode="wait">
          {/* MODE TEXTE */}
          {!isRecording && !previewUrl && (
            <motion.div
              key="text"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Écrivez un message…"
                rows={1}
                className="flex-1 rounded-2xl px-4 py-3 bg-gray-100 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-green-300 border-none resize-none min-h-[44px] max-h-[120px] placeholder-gray-500"
                style={{ overflow: "hidden" }}
              />
              {input.trim() ? (
                <button
                  onClick={handleSend}
                  className="p-3 rounded-full bg-green-500 hover:bg-green-600 text-white transition shadow-sm mb-1 flex-shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={startRecording}
                  className="p-3 rounded-full bg-gray-100 hover:bg-gray-200 transition shadow-sm mb-1 flex-shrink-0"
                >
                  <Mic className="w-4 h-4 text-gray-700" />
                </button>
              )}
            </motion.div>
          )}

          {/* ENREGISTREMENT EN COURS */}
          {isRecording && (
            <motion.div
              key="recording"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-3 text-red-500 font-medium">
                <span className="animate-pulse">●</span>
                <span className="text-gray-900">{fmtTime(recordSeconds)}</span>
                <span className="text-gray-500">Enregistrement…</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={stopRecording}
                  className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-full flex items-center gap-2 text-sm shadow-sm transition-colors"
                >
                  <Pause className="w-4 h-4" /> Stop
                </button>
                <button
                  onClick={cancelRecording}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full flex items-center gap-2 text-sm shadow-sm transition-colors"
                >
                  <X className="w-4 h-4" /> Annuler
                </button>
              </div>
            </motion.div>
          )}

          {/* PRÉVISUALISATION AUDIO */}
          {!isRecording && previewUrl && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <audio 
                  controls 
                  src={previewUrl} 
                  className="w-48 h-8 rounded-md"
                />
                <span className="text-xs text-gray-500">
                  Prévisualisation • {fmtTime(recordSeconds)}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSend}
                  className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-full text-sm flex items-center gap-2 shadow-sm transition-colors"
                >
                  <Send className="w-4 h-4" /> Envoyer
                </button>
                <button
                  onClick={cancelRecording}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full text-sm flex items-center gap-2 shadow-sm transition-colors"
                >
                  <X className="w-4 h-4" /> Annuler
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}