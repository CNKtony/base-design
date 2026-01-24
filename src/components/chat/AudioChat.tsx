// components/chat/AudioChat.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Pause, X, Send } from "lucide-react";

type AudioChatProps = {
  selectedClient: string | null;
  onSendMessage: (message: { content?: string; audio_url?: string }) => Promise<void>;
  input: string;
  setInput: (v: string) => void;
  sending: boolean;
};

type AudioState = "idle" | "recording" | "preview";

export default function AudioChat({
  selectedClient,
  onSendMessage,
  input,
  setInput,
  sending,
}: AudioChatProps) {
  const [state, setState] = useState<AudioState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  /* ---------------- utils ---------------- */

  const startTimer = () => {
    setSeconds(0);
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const cleanupPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setAudioBlob(null);
  };

  const pickMime = () => {
    const types = [
      "audio/webm;codecs=opus",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ];
    return types.find((t) => MediaRecorder.isTypeSupported(t));
  };

  /* ---------------- recording ---------------- */

  const startRecording = async () => {
    if (!selectedClient || state !== "idle" || sending) return;

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;

    const mime = pickMime();
    const recorder = new MediaRecorder(
      stream,
      mime ? { mimeType: mime } : undefined
    );

    recorderRef.current = recorder;
    chunksRef.current = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
      setAudioBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
      setState("preview");
    };

    recorder.start();
    startTimer();
    setState("recording");
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    stopTimer();
    stopStream();
  };

  const cancelRecording = () => {
    recorderRef.current?.stop();
    stopTimer();
    stopStream();
    cleanupPreview();
    setSeconds(0);
    setState("idle");
  };

  /* ---------------- send ---------------- */

  const uploadBlob = async (blob: Blob) => {
    const file = new File([blob], "voice.webm", { type: blob.type });
    const form = new FormData();
    form.append("file", file);

    const res = await fetch("/api/proxy/api/messages/upload/audio", {
      method: "POST",
      body: form,
      credentials: "include",
    });

    if (!res.ok) return null;
    const json = await res.json();
    return json.url as string;
  };

  const handleSend = async () => {
    if (!selectedClient || sending) return;

    // 🎧 audio
    if (state === "preview" && audioBlob) {
      const url = await uploadBlob(audioBlob);
      if (!url) return alert("Upload audio échoué");

      await onSendMessage({ audio_url: url });
      cleanupPreview();
      setSeconds(0);
      setState("idle");
      return;
    }

    // ✍️ texte
    if (input.trim()) {
  const msg = input.trim();
  setInput(""); // vider immédiatement
  await onSendMessage({ content: msg });
}

  };

  /* ---------------- cleanup ---------------- */

  useEffect(() => {
    return () => {
      stopTimer();
      stopStream();
      recorderRef.current?.stop();
      cleanupPreview();
    };
  }, []);

  const fmt = (s: number) =>
    `${Math.floor(s / 60)
      .toString()
      .padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  /* ---------------- UI ---------------- */

  return (
    <div className="border-t border-gray-200 bg-white p-3 flex flex-col gap-3 sticky bottom-0 shadow-inner">
      <AnimatePresence mode="wait">
        {state === "idle" && (
          <motion.div
            key="text"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="flex items-end gap-2"
          >
            <textarea
              rows={1}
              className="flex-1 rounded-2xl px-4 py-3 bg-gray-100 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-green-300 border-none resize-none min-h-[44px] max-h-[120px] placeholder-gray-500"
              placeholder="Écrivez un message…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />

            {input.trim() ? (
              <button 
                onClick={handleSend} 
                disabled={sending}
                className={`p-3 rounded-full ${
                  sending 
                    ? "bg-gray-400 cursor-not-allowed" 
                    : "bg-green-500 hover:bg-green-600 text-white transition-colors shadow-sm mb-1 flex-shrink-0"
                }`}
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={startRecording} className="p-3 rounded-full bg-gray-100 hover:bg-gray-200 transition shadow-sm mb-1 flex-shrink-0">
                <Mic className="w-4 h-4 text-gray-700" />
              </button>
            )}
          </motion.div>
        )}

        {state === "recording" && (
          <motion.div
            key="rec"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-between items-center"
          >
            <div className="flex items-center gap-2 text-red-600">
              <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse" />
              {fmt(seconds)}
            </div>
            <div className="flex gap-2">
              <button onClick={stopRecording} className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-full flex items-center gap-2 text-sm shadow-sm transition-colors">
                <Pause className="text-white w-5 h-5" />
              </button>
              <button onClick={cancelRecording} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full flex items-center gap-2 text-sm shadow-sm transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}

        {state === "preview" && previewUrl && (
          <motion.div
            key="preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-between"
          >
            <audio controls src={previewUrl} className="w-48 h-8 rounded-md"/>
            <div className="flex gap-2">
              <button onClick={handleSend} disabled={sending} className={`px-4 py-2  ${
               sending 
                 ? "bg-gray-400 cursor-not-allowed"
                 :"bg-green-500 hover:bg-green-600 text-white rounded-full text-sm flex items-center gap-2 shadow-sm transition-colors"
                 }`}>
                Envoyer
              </button>
              <button onClick={cancelRecording} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full text-sm flex items-center gap-2 shadow-sm transition-colors">
                Annuler
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
