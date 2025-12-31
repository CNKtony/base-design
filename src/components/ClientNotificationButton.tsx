// src/components/client/ClientNotificationButton.tsx
"use client"

import { useState, useEffect } from "react"
import { Bell, BellOff } from "lucide-react"
import { urlBase64ToUint8Array } from "@/lib/utils"

export default function NotificationButton() {
  const [subscribed, setSubscribed] = useState(false)

  useEffect(() => {
    checkSubscription()
  }, [])

  async function waitForServiceWorkerReady(maxRetries = 10, delayMs = 1000) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg && reg.active) return reg
      } catch (err) {}
      await new Promise((res) => setTimeout(res, delayMs))
    }
    try {
      return await navigator.serviceWorker.ready
    } catch (err) {
      return null
    }
  }

  async function checkSubscription() {
    if (!("serviceWorker" in navigator)) return

    const reg = await waitForServiceWorkerReady()
    if (!reg) return

    const sub = await reg.pushManager.getSubscription()
    setSubscribed(!!sub)
  }

  async function toggleSubscription() {
    const reg = await waitForServiceWorkerReady()
    if (!reg) return

    // Désabonnement
    if (subscribed) {
      const sub = await reg.pushManager.getSubscription()
      if (!sub) {
        setSubscribed(false)
        return
      }

      const endpoint = sub.endpoint
      await sub.unsubscribe()
      await fetch(`/api/proxy/api/client/push/unsubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ endpoint }),
      })

      setSubscribed(false)
    } 
    // Abonnement
    else {
      if (!("Notification" in window)) return

      const permission = await Notification.requestPermission()
      if (permission !== "granted") return

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      const appServerKey = urlBase64ToUint8Array(vapidKey || "")

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey as BufferSource,
      })

      await fetch(`/api/proxy/api/client/push/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(sub.toJSON()),
      })

      setSubscribed(true)
    }
  }

  return (
    <button
      onClick={toggleSubscription}
      className="p-0 rounded-full hover:bg-gray-200"
      title={subscribed ? "Se désabonner des notifications" : "S’abonner aux notifications"}
    >
      {subscribed ? <Bell className="text-green-600" /> : <BellOff className="text-gray-400" />}
    </button>
  )
}
