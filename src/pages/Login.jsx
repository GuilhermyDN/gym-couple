import { useState } from 'react'
import { Zap, Eye, EyeOff, ArrowLeft, CheckCircle } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { apiFetch } from '../api/client'

function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
      setDone(true)
    } catch (err) {
      setError(err.message || 'Erro ao processar solicitação')
    } finally {
      setLoading(false)
    }
  }

  if (done) return (
    <div className="flex flex-col items-center text-center gap-5">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
        style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.3)' }}>
        <CheckCircle size={28} style={{ color: '#34d399' }} />
      </div>
      <div>
        <h2 className="font-bold text-base mb-2" style={{ color: '#34d399', fontFamily: 'Orbitron, sans-serif' }}>
          SOLICITAÇÃO ENVIADA
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: '#6b7280' }}>
          Se este e-mail estiver cadastrado, você receberá o link de redefinição em instantes.
        </p>
        <p className="text-xs mt-3 px-3 py-2 rounded-xl" style={{ background: 'rgba(124,58,237,0.08)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.2)' }}>
          📧 Verifique sua caixa de entrada (e o spam, só por garantia).
        </p>
      </div>
      <button onClick={onBack} className="text-sm font-semibold" style={{ color: '#a78bfa' }}>
        Voltar ao login
      </button>
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack} className="flex items-center gap-2 text-xs" style={{ color: '#6b7280' }}>
        <ArrowLeft size={14} /> Voltar ao login
      </button>
      <div>
        <h2 className="font-bold text-base" style={{ color: '#a78bfa', fontFamily: 'Orbitron, sans-serif' }}>
          REDEFINIR SENHA
        </h2>
        <p className="text-xs mt-1" style={{ color: '#6b7280' }}>
          Informe seu e-mail cadastrado e enviaremos um link de acesso.
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div>
          <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>E-mail cadastrado</label>
          <input type="email" placeholder="seu@email.com" value={email} required
            onChange={e => setEmail(e.target.value)} />
        </div>
        {error && <p className="text-xs rounded-lg px-3 py-2" style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>{error}</p>}
        <button type="submit" disabled={loading}
          className="w-full py-3 rounded-xl font-bold text-sm tracking-wider"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', fontFamily: 'Orbitron, sans-serif', opacity: loading ? 0.7 : 1 }}>
          {loading ? 'ENVIANDO...' : 'SOLICITAR LINK'}
        </button>
      </form>
    </div>
  )
}

export default function Login({ onSwitch }) {
  const { login } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showForgot, setShowForgot] = useState(false)

  // Abre link de reset direto via URL ?reset=TOKEN
  const urlParams = new URLSearchParams(window.location.search)
  const resetToken = urlParams.get('reset')
  if (resetToken) {
    return <ResetPassword token={resetToken} onBack={() => window.history.replaceState({}, '', '/')} />
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await login(form)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 sl-grid-bg">
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-96 h-96 pointer-events-none opacity-20"
        style={{ background: 'radial-gradient(circle, #7c3aed, transparent 70%)' }} />

      <div className="w-full max-w-sm fade-in-up">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 pulse-purple"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)' }}>
            <Zap size={32} color="#fff" fill="#fff" />
          </div>
          <h1 className="font-orbitron text-2xl font-black glow-text-purple" style={{ color: '#a78bfa' }}>LEVELFIT</h1>
          <p className="text-sm mt-1" style={{ color: '#6b7280' }}>Arise, Hunter.</p>
        </div>

        <div className="card-border rounded-2xl p-5">
          {showForgot ? (
            <ForgotPassword onBack={() => setShowForgot(false)} />
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-3">
              <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>ENTRAR</p>

              <div>
                <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>E-mail</label>
                <input type="email" placeholder="seu@email.com" value={form.email} required
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              </div>

              <div className="relative">
                <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Senha</label>
                <input type={showPass ? 'text' : 'password'} placeholder="••••••••" value={form.password} required
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))} style={{ paddingRight: 40 }} />
                <button type="button" onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-7" style={{ color: '#6b7280' }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <button type="button" onClick={() => setShowForgot(true)}
                className="text-xs text-right -mt-1" style={{ color: '#a78bfa' }}>
                Esqueci minha senha
              </button>

              {error && <p className="text-xs rounded-lg px-3 py-2" style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>{error}</p>}

              <button type="submit" disabled={loading}
                className="w-full py-3 rounded-xl font-bold text-sm tracking-wider transition-all active:scale-98"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', boxShadow: '0 0 20px rgba(124,58,237,0.4)', fontFamily: 'Orbitron, sans-serif', opacity: loading ? 0.7 : 1 }}>
                {loading ? 'ENTRANDO...' : 'ENTRAR'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-sm mt-6" style={{ color: '#6b7280' }}>
          Ainda não tem conta?{' '}
          <button onClick={onSwitch} className="font-semibold" style={{ color: '#a78bfa' }}>Criar conta</button>
        </p>
      </div>
    </div>
  )
}

function ResetPassword({ token, onBack }) {
  const { login } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (password !== confirm) return setError('As senhas não coincidem')
    if (password.length < 6) return setError('A senha deve ter pelo menos 6 caracteres')
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })
      if (data?.token) {
        localStorage.setItem('gym_token', data.token)
        window.history.replaceState({}, '', '/')
        window.location.reload()
      }
      setDone(true)
    } catch (err) {
      setError(err.message || 'Link inválido ou expirado')
    } finally {
      setLoading(false)
    }
  }

  if (done) return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6">
      <div className="w-full max-w-sm text-center">
        <CheckCircle size={48} style={{ color: '#34d399', margin: '0 auto 16px' }} />
        <h2 style={{ color: '#34d399', fontFamily: 'Orbitron, sans-serif' }}>SENHA REDEFINIDA</h2>
        <p className="text-sm mt-2" style={{ color: '#6b7280' }}>Você já está logado. Bem-vindo de volta!</p>
      </div>
    </div>
  )

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 sl-grid-bg">
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-96 h-96 pointer-events-none opacity-20"
        style={{ background: 'radial-gradient(circle, #7c3aed, transparent 70%)' }} />
      <div className="w-full max-w-sm fade-in-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)' }}>
            <Zap size={28} color="#fff" fill="#fff" />
          </div>
          <h1 className="font-orbitron text-xl font-black" style={{ color: '#a78bfa' }}>NOVA SENHA</h1>
          <p className="text-xs mt-1" style={{ color: '#6b7280' }}>Defina sua nova senha de acesso</p>
        </div>

        <div className="card-border rounded-2xl p-5">
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="relative">
              <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Nova senha</label>
              <input type={showPass ? 'text' : 'password'} placeholder="Mínimo 6 caracteres" value={password} required
                onChange={e => setPassword(e.target.value)} style={{ paddingRight: 40 }} />
              <button type="button" onClick={() => setShowPass(p => !p)}
                className="absolute right-3 top-7" style={{ color: '#6b7280' }}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <div>
              <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Confirmar nova senha</label>
              <input type={showPass ? 'text' : 'password'} placeholder="Repita a senha" value={confirm} required
                onChange={e => setConfirm(e.target.value)} />
            </div>
            {error && <p className="text-xs rounded-lg px-3 py-2" style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full py-3 rounded-xl font-bold text-sm tracking-wider"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', fontFamily: 'Orbitron, sans-serif', opacity: loading ? 0.7 : 1 }}>
              {loading ? 'SALVANDO...' : 'SALVAR NOVA SENHA'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
