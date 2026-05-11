import { useState } from 'react'
import { Zap, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function Register({ onSwitch }) {
  const { register } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const submit = async () => {
    const name = form.name.trim()
    const email = form.email.trim().toLowerCase()
    if (name.length < 2) { setError('Informe seu nome'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('E-mail inválido'); return }
    if (form.password !== form.confirm) { setError('As senhas não coincidem'); return }
    if (form.password.length < 6) { setError('Senha deve ter ao menos 6 caracteres'); return }
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError('Senha deve conter letras e números'); return
    }
    setLoading(true); setError('')
    try {
      await register({ email, name, password: form.password })
      // Garante que o onboarding vai aparecer para novos usuários
      localStorage.removeItem('gym_onboarding_done')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 sl-grid-bg">
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-96 h-96 pointer-events-none opacity-15"
        style={{ background: 'radial-gradient(circle, #7c3aed, transparent 70%)' }} />

      <div className="w-full max-w-sm fade-in-up">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', boxShadow: '0 0 30px rgba(124,58,237,0.4)' }}>
            <Zap size={28} color="#fff" fill="#fff" />
          </div>
          <h1 className="font-orbitron text-xl font-black" style={{ color: '#a78bfa' }}>CRIAR CONTA</h1>
          <p className="text-xs mt-1" style={{ color: '#4b5563' }}>O Sistema irá guiar a configuração do seu perfil</p>
        </div>

        <div className="card-border rounded-2xl p-5 flex flex-col gap-4">
          <div>
            <label className="text-xs mb-1.5 block uppercase tracking-widest"
              style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Nome</label>
            <input type="text" placeholder="Seu nome completo" value={form.name}
              onChange={e => f('name', e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>

          <div>
            <label className="text-xs mb-1.5 block uppercase tracking-widest"
              style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>E-mail</label>
            <input type="email" placeholder="seu@email.com" value={form.email}
              onChange={e => f('email', e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>

          <div>
            <label className="text-xs mb-1.5 block uppercase tracking-widest"
              style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Senha</label>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} placeholder="Mínimo 6 caracteres"
                value={form.password} onChange={e => f('password', e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submit()}
                style={{ paddingRight: 40 }} />
              <button type="button" onClick={() => setShowPw(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: '#4b5563' }}>
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs mb-1.5 block uppercase tracking-widest"
              style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Confirmar senha</label>
            <input type={showPw ? 'text' : 'password'} placeholder="Repita a senha"
              value={form.confirm} onChange={e => f('confirm', e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>

          {error && (
            <p className="text-xs px-3 py-2 rounded-lg"
              style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>
              {error}
            </p>
          )}

          <button onClick={submit}
            disabled={loading || !form.name || !form.email || !form.password || !form.confirm}
            className="w-full py-3 rounded-xl font-bold text-sm tracking-wider mt-1"
            style={{
              background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
              color: '#fff',
              fontFamily: 'Orbitron, sans-serif',
              opacity: (loading || !form.name || !form.email || !form.password || !form.confirm) ? 0.5 : 1,
              boxShadow: '0 0 20px rgba(124,58,237,0.3)',
            }}>
            {loading ? 'CRIANDO CONTA...' : 'CRIAR CONTA ⚡'}
          </button>
        </div>

        <p className="text-center text-sm mt-6" style={{ color: '#6b7280' }}>
          Já tem conta?{' '}
          <button onClick={onSwitch} className="font-semibold" style={{ color: '#a78bfa' }}>Entrar</button>
        </p>
      </div>
    </div>
  )
}
