import { useState } from 'react'
import { Heart, Copy, Check, Link2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function LinkPartner() {
  const { user, linkPartner, refreshUser } = useAuth()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [copied, setCopied] = useState(false)

  const copyCode = () => {
    navigator.clipboard.writeText(user.partner_code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true); setError(''); setSuccess('')
    try {
      const res = await linkPartner(code.trim().toUpperCase())
      setSuccess(`Vinculado com ${res.partner.name}!`)
      setTimeout(() => refreshUser(), 1000)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 sl-grid-bg">
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-80 h-80 pointer-events-none opacity-15"
        style={{ background: 'radial-gradient(circle, #ec4899, transparent 70%)' }} />

      <div className="w-full max-w-sm fade-in-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg, #ec4899, #7c3aed)' }}>
            <Heart size={30} color="#fff" fill="#fff" />
          </div>
          <h1 className="font-orbitron text-xl font-black" style={{ color: '#f9a8d4', textShadow: '0 0 20px rgba(244,114,182,0.6)' }}>
            VINCULAR PARCEIRO
          </h1>
          <p className="text-sm mt-2" style={{ color: '#9ca3af' }}>Conecte-se com seu parceiro para compartilhar treinos e progresso</p>
        </div>

        {/* Seu código */}
        <div className="rounded-2xl p-5 mb-4" style={{ background: 'rgba(236,72,153,0.06)', border: '1px solid rgba(236,72,153,0.2)' }}>
          <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#9d4070', fontFamily: 'Rajdhani, sans-serif' }}>SEU CÓDIGO DE PARCEIRO</p>
          <div className="flex items-center gap-3">
            <span className="font-orbitron text-3xl font-black tracking-widest" style={{ color: '#f472b6', textShadow: '0 0 20px rgba(244,114,182,0.5)' }}>
              {user?.partner_code}
            </span>
            <button onClick={copyCode} className="ml-auto p-2 rounded-xl transition-all"
              style={{ background: copied ? 'rgba(52,211,153,0.2)' : 'rgba(236,72,153,0.1)', border: `1px solid ${copied ? 'rgba(52,211,153,0.3)' : 'rgba(236,72,153,0.2)'}` }}>
              {copied ? <Check size={16} style={{ color: '#34d399' }} /> : <Copy size={16} style={{ color: '#f472b6' }} />}
            </button>
          </div>
          <p className="text-xs mt-2" style={{ color: '#6b7280' }}>Compartilhe esse código com seu parceiro</p>
        </div>

        {/* Inserir código da parceira */}
        <form onSubmit={submit} className="card-border rounded-2xl p-5 flex flex-col gap-3">
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>INSERIR CÓDIGO DO PARCEIRO</p>
          <input
            type="text"
            placeholder="ABC123"
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            className="text-center font-orbitron text-xl tracking-widest"
            style={{ letterSpacing: '0.2em' }}
          />
          {error && <p className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>{error}</p>}
          {success && <p className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(52,211,153,0.1)', color: '#34d399', border: '1px solid rgba(52,211,153,0.2)' }}>{success}</p>}
          <button type="submit" disabled={loading || code.length < 6}
            className="w-full py-3 rounded-xl font-bold text-sm tracking-wider"
            style={{ background: 'linear-gradient(135deg, #ec4899, #7c3aed)', color: '#fff', fontFamily: 'Orbitron, sans-serif', opacity: code.length < 6 ? 0.4 : 1 }}>
            <Link2 size={14} className="inline mr-2" />
            {loading ? 'VINCULANDO...' : 'VINCULAR'}
          </button>
        </form>
      </div>
    </div>
  )
}
