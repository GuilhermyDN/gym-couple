import { useState, useEffect } from 'react'
import { API_ORIGIN } from '../api/client'

const SW_URL = '/sw.js'

async function registerSW() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
  const reg = await navigator.serviceWorker.register(SW_URL)
  await navigator.serviceWorker.ready
  return reg
}

async function getVapidKey() {
  const res = await fetch(`${API_ORIGIN}/api/push/vapid-key`)
  const { publicKey } = await res.json()
  return publicKey
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

export function usePush() {
  const [permission, setPermission] = useState(Notification.permission)
  const [subscribed, setSubscribed] = useState(false)

  useEffect(() => {
    navigator.serviceWorker?.getRegistration(SW_URL).then(async (reg) => {
      if (!reg) return
      const sub = await reg.pushManager.getSubscription()
      setSubscribed(!!sub)
    })
  }, [])

  async function subscribe() {
    try {
      const perm = await Notification.requestPermission()
      setPermission(perm)
      if (perm !== 'granted') return false

      const reg = await registerSW()
      if (!reg) return false

      const vapidKey = await getVapidKey()
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      })

      const token = localStorage.getItem('gym_token')
      await fetch(`${API_ORIGIN}/api/push/subscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ subscription: sub }),
      })

      setSubscribed(true)
      return true
    } catch (err) {
      console.error('Push subscribe error:', err)
      return false
    }
  }

  return { permission, subscribed, subscribe }
}
