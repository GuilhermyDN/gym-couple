import { useState, useEffect } from 'react'
import { useAuth } from './hooks/useAuth'
import { API_ORIGIN } from './api/client'
import BottomNav from './components/BottomNav'
import Toast from './components/Toast'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'
import MeuTreino from './pages/MeuTreino'
import TreinoDela from './pages/TreinoDela'
import Macros from './pages/Macros'
import Evolucao from './pages/Evolucao'
import Agua from './pages/Agua'
import Feed from './pages/Feed'
import Coach from './pages/Coach'
import Anamnese from './pages/Anamnese'
import Cardio from './pages/Cardio'
import Login from './pages/Login'
import Register from './pages/Register'
import Onboarding from './pages/Onboarding'

const PAGES = {
  home: Home, treino: MeuTreino, dela: TreinoDela,
  agua: Agua, macros: Macros, evolucao: Evolucao,
  feed: Feed, coach: Coach, anamnese: Anamnese, cardio: Cardio,
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// Wrapper persistente — nunca desmonta, evita flash preto no iOS
// `edgeToEdge`: quando true, o conteúdo pinta na safe-area-inset-top
// (usado na main view pra banner cobrir a área da notch); caso contrário aplica padding.
function Shell({ children, screenKey, edgeToEdge = false }) {
  return (
    <div style={{
      flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
      background: '#07070f', overflow: 'hidden',
      paddingTop: edgeToEdge ? 0 : 'env(safe-area-inset-top)',
    }}
      className="sl-grid-bg">
      <div key={screenKey} className="screen-enter" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const { isLoggedIn, isChecking, networkError, user } = useAuth()
  const [tab, setTab] = useState('home')
  const [authView, setAuthView] = useState('login')
  const [ready, setReady] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showAnamnese, setShowAnamnese] = useState(false)
  const [routeChecking, setRouteChecking] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 300)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!isLoggedIn || !user) {
      setShowOnboarding(false); setShowAnamnese(false); setRouteChecking(false); return
    }
    setRouteChecking(true)

    // Verifica onboarding pelo banco (não localStorage — funciona em qualquer dispositivo)
    if (!user.onboarding_done) {
      setShowOnboarding(true); setRouteChecking(false); return
    }

    const token = localStorage.getItem('gym_token')
    fetch(`${API_ORIGIN}/api/anamnese/latest`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) { setShowAnamnese(true) }
        else if (data.status === 'pending') {
          if (!localStorage.getItem(`gym_anamnese_${user?.id}_dismissed`)) setShowAnamnese(true)
        } else if (data.status === 'done') {
          if (!localStorage.getItem(`gym_anamnese_${user?.id}_results_seen`)) setShowAnamnese(true)
        }
      })
      .catch(() => {})
      .finally(() => setRouteChecking(false))
  }, [isLoggedIn, user?.id, user?.onboarding_done])

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (!ready || isChecking || routeChecking) return (
    <Shell screenKey="loading">
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-2 animate-spin"
            style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
          <p className="font-orbitron text-sm glow-text-purple" style={{ color: '#a78bfa' }}>LOADING...</p>
        </div>
      </div>
    </Shell>
  )

  // ── Server offline ───────────────────────────────────────────────────────────
  if (networkError) return (
    <Shell screenKey="error">
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px' }}>
        <div className="flex flex-col items-center gap-4 text-center" style={{ maxWidth: 300 }}>
          <div className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)' }}>
            <span style={{ fontSize: 22 }}>⚡</span>
          </div>
          <p className="font-orbitron text-sm" style={{ color: '#f87171' }}>SERVIDOR OFFLINE</p>
          <p className="text-xs leading-relaxed" style={{ color: '#6b7280' }}>
            Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.
          </p>
          <button onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-xl text-sm font-bold"
            style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#a78bfa', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.1em' }}>
            TENTAR NOVAMENTE
          </button>
        </div>
      </div>
    </Shell>
  )

  // ── Auth ─────────────────────────────────────────────────────────────────────
  if (!isLoggedIn) return (
    <Shell screenKey={authView}>
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {authView === 'login'
          ? <Login onSwitch={() => setAuthView('register')} />
          : <Register onSwitch={() => setAuthView('login')} />}
      </div>
    </Shell>
  )

  // ── Onboarding ───────────────────────────────────────────────────────────────
  if (showOnboarding) return (
    <Shell screenKey="onboarding">
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <Onboarding onDone={() => { setShowOnboarding(false); setShowAnamnese(true) }} />
      </div>
    </Shell>
  )

  // ── Anamnese / avaliação ─────────────────────────────────────────────────────
  if (showAnamnese) return (
    <Shell screenKey="anamnese">
      <div style={{ height: 1, flexShrink: 0, background: 'linear-gradient(90deg, transparent, rgba(124,58,237,0.5), rgba(59,130,246,0.5), transparent)' }} />
      <div className="text-center py-2 px-4" style={{ flexShrink: 0, background: 'rgba(124,58,237,0.08)', borderBottom: '1px solid rgba(124,58,237,0.15)' }}>
        <p className="text-xs" style={{ color: '#6b7280' }}>
          🎁 <span style={{ color: '#a78bfa' }}>Avaliação gratuita</span> — LevelFit é gratuito até lançar no app
        </p>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px calc(32px + env(safe-area-inset-bottom))', maxWidth: 480, width: '100%', margin: '0 auto' }}>
        <Anamnese
          onNavigate={(page) => { if (page !== 'anamnese') { setShowAnamnese(false); setTab(page || 'home') } }}
          onDone={(status) => {
            // For 'pending': mark dismissed so it doesn't show every login
            // For 'done': no gate — always show results on next login
            if (status === 'done') localStorage.setItem(`gym_anamnese_${user?.id}_results_seen`, '1')
            else localStorage.setItem(`gym_anamnese_${user?.id}_dismissed`, '1')
            setShowAnamnese(false)
          }}
        />
      </div>
    </Shell>
  )

  // ── Main app ─────────────────────────────────────────────────────────────────
  const Page = PAGES[tab] || Home
  const isCoach = tab === 'coach'

  return (
    <Shell screenKey="main" edgeToEdge>
      {/* Banner topo — pinta na safe-area (notch/Dynamic Island) */}
      <div style={{
        flexShrink: 0,
        background: 'rgba(124,58,237,0.06)',
        borderBottom: '1px solid rgba(124,58,237,0.1)',
        paddingTop: 'calc(env(safe-area-inset-top) + 6px)',
        paddingBottom: 6,
      }}>
        <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, rgba(124,58,237,0.5), rgba(59,130,246,0.5), transparent)', marginBottom: 6 }} />
        <p className="text-xs text-center px-4" style={{ color: '#4b5563' }}>
          🎁 <span style={{ color: '#7c3aed' }}>Gratuito</span> — LevelFit é gratuito até lançar no app
        </p>
      </div>

      <main style={{
        flex: 1, minHeight: 0,
        display: 'flex', flexDirection: 'column',
        overflow: isCoach ? 'hidden' : 'auto',
        padding: isCoach ? 0 : '16px 16px calc(90px + env(safe-area-inset-bottom))',
        maxWidth: isCoach ? '100%' : 480,
        width: '100%', margin: '0 auto',
      }}>
        <ErrorBoundary>
          <Page onNavigate={setTab} />
        </ErrorBoundary>
      </main>

      <BottomNav active={tab} onChange={setTab} />
      <Toast />
    </Shell>
  )
}
