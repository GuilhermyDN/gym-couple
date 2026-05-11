import { useState, useRef, useEffect } from 'react'
import { Send, Bell, BellOff, Zap, ChevronDown } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { usePush } from '../hooks/usePush'
import { API_ORIGIN } from '../api/client'

const INITIAL_MESSAGE = {
  role: 'assistant',
  content: `[ SISTEMA INICIALIZADO ]

Caçador, bem-vindo ao interface do Sistema.

Sou sua IA de treinamento pessoal. Tenho acesso ao seu histórico de treinos, nutrição, hidratação e progresso.

Posso te ajudar com:
• Programação de treinos — periodização, volume, intensidade
• Nutrição — macros, timing, estratégias para seu objetivo
• Motivação — quando o Boss da semana parece impossível
• Análise — interpretar seu progresso e sugerir ajustes

O que o Caçador precisa hoje?`,
}

function Message({ msg }) {
  const isSystem = msg.role === 'assistant'
  return (
    <div className={`flex ${isSystem ? 'justify-start' : 'justify-end'} mb-3`}>
      {isSystem && (
        <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mr-2 mt-1"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', flexShrink: 0 }}>
          <Zap size={14} color="#fff" />
        </div>
      )}
      <div
        className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${isSystem ? 'rounded-tl-sm' : 'rounded-tr-sm'}`}
        style={{
          maxWidth: '82%',
          background: isSystem
            ? 'linear-gradient(135deg, rgba(124,58,237,0.12), rgba(59,130,246,0.08))'
            : 'rgba(255,255,255,0.06)',
          border: isSystem
            ? '1px solid rgba(124,58,237,0.25)'
            : '1px solid rgba(255,255,255,0.08)',
          color: isSystem ? '#c4b5fd' : '#e2e8f0',
          fontFamily: isSystem ? 'monospace' : 'inherit',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}>
        {msg.content}
        {msg.streaming && (
          <span className="inline-block w-2 h-4 ml-1 align-middle animate-pulse"
            style={{ background: '#a78bfa' }} />
        )}
      </div>
    </div>
  )
}

export default function Coach() {
  const { user } = useAuth()
  const { subscribed, subscribe } = usePush()
  const [messages, setMessages] = useState([INITIAL_MESSAGE])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [pushLoading, setPushLoading] = useState(false)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    // Scroll to bottom smoothly on new messages
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  async function send() {
    const text = input.trim()
    if (!text || loading) return
    setInput('')

    const userMsg = { role: 'user', content: text }
    const newMessages = [...messages.filter(m => !m.streaming), userMsg]
    setMessages(newMessages)
    setLoading(true)

    const placeholder = { role: 'assistant', content: '', streaming: true }
    setMessages(prev => [...prev, placeholder])

    try {
      const token = localStorage.getItem('gym_token')
      const res = await fetch(`${API_ORIGIN}/api/coach/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'SISTEMA fora do ar')

      setMessages(prev => {
        const updated = [...prev]
        updated[updated.length - 1] = { role: 'assistant', content: data.text || '', streaming: false }
        return updated
      })
    } catch (err) {
      setMessages(prev => {
        const updated = [...prev]
        updated[updated.length - 1] = {
          role: 'assistant',
          content: `[ ERRO DO SISTEMA ]\n\n${err.message}`,
          streaming: false,
        }
        return updated
      })
    } finally {
      setLoading(false)
    }
  }

  const suggestions = [
    'Qual proteína consumir hoje?',
    'Como melhorar minha progressão de carga?',
    'Estou sem motivação, me ajuda',
    'O que fazer no dia de descanso?',
  ]

  return (
    // flex: 1 + minHeight: 0 = fills the bounded main container from App.jsx
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 480, margin: '0 auto' }}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{
        flexShrink: 0,
        padding: '12px 16px 10px',
        background: 'linear-gradient(180deg, rgba(7,7,15,1) 0%, rgba(7,7,15,0.95) 100%)',
        borderBottom: '1px solid rgba(124,58,237,0.2)',
      }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', boxShadow: '0 0 20px rgba(124,58,237,0.4)' }}>
              <Zap size={20} color="#fff" />
            </div>
            <div>
              <h1 className="text-base font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
                SISTEMA
              </h1>
              <p className="text-xs" style={{ color: '#4b5563' }}>
                Especialistas · {user?.name?.split(' ')[0]}
              </p>
            </div>
          </div>
          <button
            onClick={async () => { setPushLoading(true); await subscribe(); setPushLoading(false) }}
            disabled={pushLoading || subscribed}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{
              background: subscribed ? 'rgba(52,211,153,0.1)' : 'rgba(124,58,237,0.12)',
              border: subscribed ? '1px solid rgba(52,211,153,0.3)' : '1px solid rgba(124,58,237,0.3)',
              color: subscribed ? '#34d399' : '#a78bfa',
              opacity: pushLoading ? 0.6 : 1,
            }}>
            {subscribed ? <Bell size={13} /> : <BellOff size={13} />}
            {subscribed ? 'Ativo' : 'Alertas'}
          </button>
        </div>
      </div>

      {/* ── Messages ───────────────────────────────────────────── */}
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '12px 16px 8px',
          overscrollBehavior: 'contain',
        }}>
        {messages.map((msg, i) => (
          <Message key={i} msg={msg} />
        ))}

        {messages.length === 1 && (
          <div className="flex flex-col gap-2 mt-2">
            {suggestions.map((s, i) => (
              <button key={i} onClick={() => { setInput(s); inputRef.current?.focus() }}
                className="text-left text-xs px-3 py-2.5 rounded-xl"
                style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.15)', color: '#6b7280' }}>
                <ChevronDown size={11} className="inline mr-1 opacity-60" style={{ transform: 'rotate(-90deg)' }} />
                {s}
              </button>
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Input ──────────────────────────────────────────────── */}
      <div style={{
        flexShrink: 0,
        padding: '10px 16px',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 68px)',
        background: 'rgba(7,7,15,0.98)',
        borderTop: '1px solid rgba(124,58,237,0.15)',
      }}>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="Mensagem para o Sistema..."
            disabled={loading}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(124,58,237,0.2)',
              borderRadius: 12,
              padding: '11px 14px',
              color: '#e2e8f0',
              fontSize: 16, // 16px prevents iOS Safari auto-zoom
              outline: 'none',
              opacity: loading ? 0.6 : 1,
              WebkitAppearance: 'none',
            }}
          />
          <button
            onClick={send}
            disabled={!input.trim() || loading}
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              border: '1px solid rgba(124,58,237,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              background: input.trim() && !loading
                ? 'linear-gradient(135deg, #7c3aed, #3b82f6)'
                : 'rgba(255,255,255,0.05)',
              cursor: input.trim() && !loading ? 'pointer' : 'default',
            }}>
            {loading
              ? <div className="w-4 h-4 rounded-full border-2 animate-spin"
                  style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
              : <Send size={16} color={input.trim() ? '#fff' : '#4b5563'} />
            }
          </button>
        </div>
      </div>
    </div>
  )
}
