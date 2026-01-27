// src/components/client/ClientNotificationButton.tsx
"use client"

import { useState, useEffect } from "react"
import { Bell, BellOff, AlertTriangle } from "lucide-react"
import { urlBase64ToUint8Array } from "@/lib/utils"

type PermissionState = "default" | "granted" | "denied"

export default function NotificationButton() {
  const [mounted, setMounted] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [permission, setPermission] = useState<PermissionState>("default")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setMounted(true)
    syncState()
  }, [])

  async function syncState() {
    if (!("Notification" in window)) return

    setPermission(Notification.permission)

    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    setSubscribed(!!sub)
  }

  async function toggleSubscription() {
    if (!mounted || loading) return
    setLoading(true)

    try {
      const reg = await navigator.serviceWorker.ready
      const existingSub = await reg.pushManager.getSubscription()

      setPermission(Notification.permission)
      setSubscribed(!!existingSub)

      if (Notification.permission === "denied") {
        alert(
          "Les notifications sont bloquées.\n\n" +
          "👉 Active-les dans les paramètres du navigateur puis recharge la page."
        )
        return
      }

      // UNSUBSCRIBE
      if (existingSub) {
        await existingSub.unsubscribe()

        await fetch("/api/proxy/api/client/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ endpoint: existingSub.endpoint }),
        })

        setSubscribed(false)
        return
      }

      // Permission
      if (Notification.permission === "default") {
        const result = await Notification.requestPermission()
        setPermission(result)
        if (result !== "granted") return
      }

      // SUBSCRIBE
      const newSub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
        ) as BufferSource,
      })

      await fetch("/api/proxy/api/client/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newSub.toJSON()),
      })

      setSubscribed(true)
    } finally {
      setLoading(false)
    }
  }

  // 🚫 PAS DE SSR POUR CE COMPOSANT
  if (!mounted) return null

  return (
    <button
      onClick={toggleSubscription}
      disabled={loading}
      title={
        permission === "denied"
          ? "Notifications bloquées — voir paramètres"
          : subscribed
          ? "Se désabonner des notifications"
          : "S’abonner aux notifications"
      }
      className={`relative p-2 rounded-full hover:bg-gray-200 ${
        loading ? "opacity-50 cursor-not-allowed" : ""
      }`}
    >
      {permission === "denied" ? (
        <AlertTriangle className="text-red-500" />
      ) : subscribed ? (
        <Bell className="text-green-600" />
      ) : (
        <BellOff className="text-gray-400" />
      )}
    </button>
  )
}

