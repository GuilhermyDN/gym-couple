import { useState, useEffect, useCallback } from 'react'

// ─── Singleton global (funciona fora do React também) ─────────────────────────
let _addToast = null
export function toast(message, type = 'error', duration = 4000) {
  if (_addToast) _addToast(message, type, duration)
  else console.warn('[Toast]', type, message)
}
export const toastSuccess = (msg, dur) => toast(msg, 'success', dur)
export const toastError   = (msg, dur) => toast(msg, 'error',   dur)
export const toastInfo    = (msg, dur) => toast(msg, 'info',    dur)

// ─── Estilos por tipo ─────────────────────────────────────────────────────────
const STYLES = {
  error:   { bg: 'rgba(220,38,38,0.97)',   border: 'rgba(239,68,68,0.4)',   icon: '⚠️' },
  success: { bg: 'rgba(5,150,105,0.97)',   border: 'rgba(16,185,129,0.4)',  icon: '✅' },
  info:    { bg: 'rgba(79,70,229,0.97)',   border: 'rgba(124,58,237,0.4)',  icon: 'ℹ️' },
}

// ─── Componente ───────────────────────────────────────────────────────────────
export default function Toast() {
  const [toasts, setToasts] = useState([])

  const add = useCallback((message, type, duration) => {
    const id = Date.now() + Math.random()
    setToasts(prev => [...prev.slice(-4), { id, message, type, duration }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration)
  }, [])

  // Registra singleton
  useEffect(() => { _addToast = add; return () => { _addToast = null } }, [add])

  // Escuta evento global (para uso fora do React)
  useEffect(() => {
    const handler = (e) => add(e.detail.message, e.detail.type || 'error', e.detail.duration || 4000)
    window.addEventListener('app:toast', handler)
    return () => window.removeEventListener('app:toast', handler)
  }, [add])

  if (!toasts.length) return null

  return (
    <div style={{
      position: 'fixed', bottom: 88, left: 0, right: 0,
      zIndex: 9999, display: 'flex', flexDirection: 'column',
      alignItems: 'center', gap: 8, padding: '0 16px',
      pointerEvents: 'none',
    }}>
      {toasts.map(t => {
        const s = STYLES[t.type] || STYLES.error
        return (
          <div key={t.id}
            onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
            style={{
              pointerEvents: 'all', cursor: 'pointer',
              width: '100%', maxWidth: 420,
              padding: '11px 16px',
              borderRadius: 14,
              background: s.bg,
              border: `1px solid ${s.border}`,
              boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
              fontSize: '0.83rem', fontWeight: 600,
              color: '#fff', lineHeight: 1.4,
              display: 'flex', alignItems: 'flex-start', gap: 8,
              animation: 'toastIn 0.22s cubic-bezier(0.34,1.56,0.64,1)',
            }}>
            <span style={{ fontSize: '1rem', flexShrink: 0, marginTop: 1 }}>{s.icon}</span>
            <span style={{ flex: 1 }}>{t.message}</span>
            <span style={{ opacity: 0.6, fontSize: '0.7rem', flexShrink: 0, marginTop: 2 }}>✕</span>
          </div>
        )
      })}
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateY(12px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0)     scale(1);    }
        }
      `}</style>
    </div>
  )
}
