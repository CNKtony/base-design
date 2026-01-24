"use client"

import { useRef, useState, useEffect } from "react"
import { Pause, Send, Download } from "lucide-react"

type Props = {
  src: string
}

/* ===========================
   IndexedDB helpers
   =========================== */

const DB_NAME = "audio-downloads"
const STORE_NAME = "files"

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)

    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME)
      }
    }

    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function loadChunks(key: string): Promise<ArrayBuffer[] | null> {
  const db = await openDB()
  const tx = db.transaction(STORE_NAME, "readonly")
  const store = tx.objectStore(STORE_NAME)

  return new Promise(resolve => {
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => resolve(null)
  })
}

async function appendChunk(key: string, chunk: ArrayBuffer) {
  const db = await openDB()
  const tx = db.transaction(STORE_NAME, "readwrite")
  const store = tx.objectStore(STORE_NAME)

  const existing: ArrayBuffer[] =
    (await new Promise(res => {
      const r = store.get(key)
      r.onsuccess = () => res(r.result ?? [])
      r.onerror = () => res([])
    })) as ArrayBuffer[]

  store.put([...existing, chunk], key)
}

/* ===========================
   Component
   =========================== */

export default function AudioMessage({ src }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speed, setSpeed] = useState<1 | 1.5>(1)

  const [isDownloaded, setIsDownloaded] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)

  const downloadedBytesRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  /* ===========================
     Restore from IndexedDB
     =========================== */

  useEffect(() => {
    ;(async () => {
      const saved = await loadChunks(src)
      if (!saved || saved.length === 0) return

      const size = saved.reduce((s, b) => s + b.byteLength, 0)
      downloadedBytesRef.current = size

      const blob = new Blob(saved, { type: "audio/mpeg" })
      const url = URL.createObjectURL(blob)

      setAudioUrl(url)
      setIsDownloaded(true)
    })()
  }, [src])

  /* ===========================
     Utils
     =========================== */

  const formatTime = (t: number) => {
    if (!t || isNaN(t)) return "0:00"
    const m = Math.floor(t / 60)
    const s = Math.floor(t % 60)
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  const togglePlay = () => {
    if (!audioRef.current || !isDownloaded) return

    document.querySelectorAll("audio").forEach(a => {
      if (a !== audioRef.current) a.pause()
    })

    audioRef.current.paused
      ? audioRef.current.play()
      : audioRef.current.pause()
  }

  /* ===========================
     Download with resume
     =========================== */

  const downloadAudio = async () => {
    if (isDownloading) return

    setIsDownloading(true)
    abortRef.current = new AbortController()

    const headers: HeadersInit = {}
    if (downloadedBytesRef.current > 0) {
      headers["Range"] = `bytes=${downloadedBytesRef.current}-`
    }

    const res = await fetch(src, {
      headers,
      signal: abortRef.current.signal,
    })

    const total =
      Number(res.headers.get("Content-Length")) +
      downloadedBytesRef.current

    const reader = res.body!.getReader()
    const chunks: ArrayBuffer[] = []
    let received = downloadedBytesRef.current

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const buffer = value.buffer.slice(
        value.byteOffset,
        value.byteOffset + value.byteLength
      )

      chunks.push(buffer)
      await appendChunk(src, buffer)

      received += value.byteLength
      downloadedBytesRef.current = received
      setProgress(Math.floor((received / total) * 100))
    }

    const blob = new Blob(chunks, { type: "audio/mpeg" })
    const url = URL.createObjectURL(blob)

    setAudioUrl(url)
    setIsDownloaded(true)
    setIsDownloading(false)
  }

  /* ===========================
     Render
     =========================== */

  return (
    <div className="flex items-center gap-3 w-[240px] max-w-full">
      {!isDownloaded ? (
        <button
          onClick={downloadAudio}
          className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center"
        >
          <Download className="w-4 h-4 text-green-400" />
        </button>
      ) : (
        <button
          onClick={togglePlay}
          className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 text-green-400" />
          ) : (
            <Send className="w-4 h-4 text-green-400 rotate-20" />
          )}
        </button>
      )}

      <div className="flex-1">
        {!isDownloaded ? (
          <div className="text-[10px] opacity-70">
            Téléchargement… {progress}%
          </div>
        ) : (
          <>
            <input
              type="range"
              min={0}
              max={duration || 0}
              value={currentTime}
              onChange={(e) => {
                if (!audioRef.current) return
                audioRef.current.currentTime = Number(e.target.value)
              }}
              className="w-full h-1 bg-white/10 rounded-full"
            />
            <div className="flex justify-between text-[10px] mt-1 opacity-70">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </>
        )}
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="none"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={() =>
            audioRef.current &&
            setCurrentTime(audioRef.current.currentTime)
          }
          onLoadedMetadata={() =>
            audioRef.current &&
            setDuration(audioRef.current.duration)
          }
          onEnded={() => {
            setIsPlaying(false)
            setCurrentTime(0)
          }}
        />
      )}

      {isDownloaded && (
        <button
          onClick={() => {
            if (!audioRef.current) return
            const next = speed === 1 ? 1.5 : 1
            setSpeed(next)
            audioRef.current.playbackRate = next
          }}
          className="text-[10px] px-2 py-1 rounded bg-white/10"
        >
          x{speed}
        </button>
      )}
    </div>
  )
}
