import { useState, useEffect, useRef } from 'react'
import { Flame, Droplets, Dumbbell, TrendingUp, Zap, Link2, Copy, Check, Bell, BellOff, Camera, FileText, ChevronRight, Clock } from 'lucide-react'
import { api, API_ORIGIN } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { usePush } from '../hooks/usePush'
import { toast } from '../components/Toast'

function StatCard({ label, value, unit, icon: Icon, glow }) {
  return (
    <div className={`rounded-xl p-4 flex flex-col gap-1 ${glow === 'purple' ? 'card-border' : 'card-border-blue'}`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>{label}</span>
        <Icon size={14} style={{ color: glow === 'purple' ? '#a78bfa' : '#60a5fa' }} />
      </div>
      <div className="flex items-end gap-1">
        <span className="text-2xl font-bold" style={{ color: glow === 'purple' ? '#a78bfa' : '#60a5fa', fontFamily: 'Orbitron, sans-serif' }}>{value}</span>
        <span className="text-xs mb-1" style={{ color: '#6b7280' }}>{unit}</span>
      </div>
    </div>
  )
}

export default function Home({ onNavigate }) {
  const { user, hasPartner, partner, linkPartner, logout, refreshUser } = useAuth()
  const { permission, subscribed, subscribe } = usePush()
  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const todayStr = new Date().toISOString().slice(0, 10)

  const [waterGlasses, setWaterGlasses] = useState(0)
  const [waterGoal, setWaterGoal] = useState(8)
  const [lastWeight, setLastWeight] = useState('—')
  const [workoutsThisWeek, setWorkoutsThisWeek] = useState(0)

  const [linkCode, setLinkCode] = useState('')
  const [showLink, setShowLink] = useState(false)
  const [linking, setLinking] = useState(false)
  const [linkError, setLinkError] = useState('')
  const [copied, setCopied] = useState(false)

  const [avatarUploading, setAvatarUploading] = useState(false)
  const [notifActivating, setNotifActivating] = useState(false)
  const [anamneseStatus, setAnamneseStatus] = useState(null) // null | 'pending' | 'done'

  useEffect(() => {
    const now = new Date()
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() - now.getDay())

    const token = localStorage.getItem('gym_token')
    Promise.all([
      api.water.get(todayStr),
      api.progress.list(),
      api.sessions.list({ start: startOfWeek.toISOString().slice(0, 10), end: todayStr }),
      fetch(`${API_ORIGIN}/api/anamnese/latest`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok ? r.json() : null).catch(err => { console.error('anamnese load error', err); return null }),
    ]).then(([water, progress, sessions, anamnese]) => {
      if (water) { setWaterGlasses(water.glasses); setWaterGoal(water.goal_glasses) }
      if (progress?.length) setLastWeight(progress[0].weight_kg || '—')
      if (sessions) setWorkoutsThisWeek(sessions.length)
      if (anamnese?.status) setAnamneseStatus(anamnese.status)
    }).catch(err => {
      console.error('home load error', err)
    })
  }, [])

  const copyCode = () => {
    navigator.clipboard.writeText(user?.partner_code || '')
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const submitLink = async (e) => {
    e.preventDefault()
    setLinking(true); setLinkError('')
    try {
      await linkPartner(linkCode.trim().toUpperCase())
      setShowLink(false)
    } catch (err) { setLinkError(err.message) } finally { setLinking(false) }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarUploading(true)
    try {
      await api.auth.uploadAvatar(file)
      await refreshUser()
    } catch (err) {
      toast(err.message || 'Erro ao enviar avatar', 'error')
    } finally { setAvatarUploading(false) }
  }

  const handleEnableNotifs = async () => {
    setNotifActivating(true)
    try {
      await subscribe()
    } catch (err) {
      toast(err.message || 'Erro ao ativar notificações', 'error')
    }
    setNotifActivating(false)
  }

  const showNotifBanner = permission !== 'granted' && !subscribed

  return (
    <div className="flex flex-col gap-4 fade-in-up">

      {/* Header com avatar */}
      <div className="relative rounded-2xl overflow-hidden p-5"
        style={{ background: 'linear-gradient(135deg, #1a0a3a 0%, #0a0a1f 50%, #0a1a3a 100%)', border: '1px solid rgba(124,58,237,0.3)' }}>
        <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #7c3aed, transparent)', transform: 'translate(30%, -30%)' }} />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs uppercase tracking-widest mb-0.5" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>{today}</p>
            <h1 className="text-2xl font-bold glow-text-purple mb-0.5" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
              ARISE, {user?.name?.split(' ')[0]?.toUpperCase()}
            </h1>
            <p className="text-sm" style={{ color: '#94a3b8' }}>
              {hasPartner ? `Conectado com ${partner?.name?.split(' ')[0]}` : 'Sua jornada começa agora.'}
            </p>
          </div>

          {/* Avatar — toque para trocar foto */}
          <label className="cursor-pointer flex-shrink-0" style={{ position: 'relative' }}>
            <div className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center"
              style={{ border: '2px solid rgba(124,58,237,0.5)', background: 'rgba(124,58,237,0.15)' }}>
              {avatarUploading ? (
                <div className="w-5 h-5 rounded-full border-2 animate-spin"
                  style={{ borderColor: '#a78bfa', borderTopColor: 'transparent' }} />
              ) : user?.avatar_path ? (
                <img src={user.avatar_path} alt="Avatar"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              ) : (
                <span className="text-xl font-bold" style={{ color: '#a78bfa', fontFamily: 'Orbitron, sans-serif' }}>
                  {user?.name?.charAt(0)?.toUpperCase()}
                </span>
              )}
            </div>
            {/* Ícone de câmera sobreposto */}
            {!avatarUploading && (
              <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', border: '1.5px solid #0a0a1f' }}>
                <Camera size={10} style={{ color: '#fff' }} />
              </div>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </label>
        </div>

        <div className="relative mt-4">
          <div className="flex justify-between text-xs mb-1" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
            <span>XP SEMANAL</span>
            <span>{workoutsThisWeek}/5 treinos</span>
          </div>
          <div className="h-2 rounded-full" style={{ background: 'rgba(124,58,237,0.15)' }}>
            <div className="h-full rounded-full progress-glow transition-all duration-700"
              style={{ width: `${Math.min((workoutsThisWeek / 5) * 100, 100)}%`, background: 'linear-gradient(90deg, #7c3aed, #3b82f6)' }} />
          </div>
        </div>
      </div>

      {/* Banner notificações */}
      {showNotifBanner && (
        <div className="flex items-center gap-3 rounded-xl px-4 py-3"
          style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.18)' }}>
          <Bell size={16} style={{ color: '#a78bfa', flexShrink: 0 }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: '#a78bfa' }}>Ativar notificações</p>
            <p className="text-xs" style={{ color: '#6b7280' }}>Lembretes de treino, água e macros</p>
          </div>
          <button onClick={handleEnableNotifs} disabled={notifActivating}
            className="px-3 py-1.5 rounded-lg text-xs font-bold flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', opacity: notifActivating ? 0.6 : 1 }}>
            {notifActivating ? '...' : 'Ativar'}
          </button>
        </div>
      )}

      {/* Confirmação notificações ativas */}
      {subscribed && permission === 'granted' && (
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl"
          style={{ background: 'rgba(52,211,153,0.06)', border: '1px solid rgba(52,211,153,0.15)' }}>
          <BellOff size={13} style={{ color: '#34d399' }} />
          <p className="text-xs" style={{ color: '#34d399' }}>Notificações ativas — você receberá lembretes no celular</p>
        </div>
      )}

      {/* Partner linking */}
      {!hasPartner && (
        <div className="rounded-xl p-4" style={{ background: 'rgba(236,72,153,0.05)', border: '1px solid rgba(236,72,153,0.2)' }}>
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-semibold" style={{ color: '#f9a8d4' }}>Vincular parceiro</p>
              <p className="text-xs" style={{ color: '#6b7280' }}>Seu código: <span className="font-bold font-orbitron" style={{ color: '#f472b6' }}>{user?.partner_code}</span></p>
            </div>
            <button onClick={copyCode} className="p-2 rounded-lg" style={{ background: 'rgba(236,72,153,0.1)' }}>
              {copied ? <Check size={16} style={{ color: '#34d399' }} /> : <Copy size={16} style={{ color: '#f472b6' }} />}
            </button>
          </div>
          {!showLink ? (
            <button onClick={() => setShowLink(true)} className="w-full py-2 rounded-xl text-sm font-semibold"
              style={{ background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.2)', color: '#f472b6' }}>
              <Link2 size={14} className="inline mr-1" />
              Inserir código
            </button>
          ) : (
            <form onSubmit={submitLink} className="flex flex-col gap-2">
              <input type="text" placeholder="Código do parceiro (ex: ABC123)" value={linkCode}
                onChange={e => setLinkCode(e.target.value.toUpperCase())} maxLength={6}
                className="text-center font-orbitron tracking-widest" style={{ letterSpacing: '0.2em' }} />
              {linkError && <p className="text-xs" style={{ color: '#f87171' }}>{linkError}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={linking || linkCode.length < 6} className="flex-1 py-2 rounded-xl text-sm font-bold"
                  style={{ background: 'linear-gradient(135deg, #ec4899, #7c3aed)', color: '#fff', opacity: linkCode.length < 6 ? 0.4 : 1 }}>
                  {linking ? 'Vinculando...' : 'Vincular'}
                </button>
                <button type="button" onClick={() => setShowLink(false)} className="flex-1 py-2 rounded-xl text-sm"
                  style={{ background: 'rgba(255,255,255,0.04)', color: '#9ca3af' }}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Água hoje" value={waterGlasses} unit={`/${waterGoal}`} icon={Droplets} glow="blue" />
        <StatCard label="Peso atual" value={lastWeight} unit="kg" icon={TrendingUp} glow="purple" />
        <StatCard label="Treinos/semana" value={workoutsThisWeek} unit="sessões" icon={Dumbbell} glow="purple" />
        <StatCard label="Streak" value={workoutsThisWeek} unit="dias" icon={Flame} glow="blue" />
      </div>

      {/* Protocolo card */}
      {anamneseStatus === 'done' && (
        <button onClick={() => onNavigate('anamnese')}
          className="w-full text-left rounded-2xl overflow-hidden fade-in-up"
          style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.18), rgba(59,130,246,0.12))', border: '1px solid rgba(124,58,237,0.35)' }}>
          <div className="flex items-center gap-3 p-4">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', boxShadow: '0 0 16px rgba(124,58,237,0.4)' }}>
              <FileText size={20} color="#fff" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa', fontSize: 12 }}>
                MEU PROTOCOLO COMPLETO
              </p>
              <p className="text-xs mt-0.5" style={{ color: '#6b7280' }}>
                Treino · Dieta · Análise · Estudo de transformação
              </p>
            </div>
            <ChevronRight size={18} style={{ color: '#a78bfa', flexShrink: 0 }} />
          </div>
        </button>
      )}

      {anamneseStatus === 'pending' && (
        <button onClick={() => onNavigate('anamnese')}
          className="w-full text-left rounded-2xl p-4 flex items-center gap-3 fade-in-up"
          style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.18)' }}>
          <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(124,58,237,0.1)' }}>
            <Clock size={15} style={{ color: '#a78bfa' }} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold" style={{ color: '#a78bfa' }}>Protocolo em elaboração</p>
            <p className="text-xs" style={{ color: '#6b7280' }}>Nossa equipe está montando seu plano personalizado</p>
          </div>
          <ChevronRight size={16} style={{ color: '#6b7280', flexShrink: 0 }} />
        </button>
      )}

      {anamneseStatus === null && (
        <button onClick={() => onNavigate('anamnese')}
          className="w-full text-left rounded-2xl overflow-hidden fade-in-up"
          style={{ background: 'linear-gradient(135deg, rgba(220,38,38,0.12), rgba(124,58,237,0.1))', border: '1px solid rgba(220,38,38,0.3)' }}>
          <div className="flex items-center gap-3 p-4">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #dc2626, #7c3aed)', boxShadow: '0 0 16px rgba(220,38,38,0.3)' }}>
              <Zap size={20} color="#fff" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#f87171', fontSize: 12 }}>
                FAZER AVALIAÇÃO GRATUITA
              </p>
              <p className="text-xs mt-0.5" style={{ color: '#6b7280' }}>
                Treino, dieta e análise personalizada para você
              </p>
            </div>
            <ChevronRight size={18} style={{ color: '#f87171', flexShrink: 0 }} />
          </div>
        </button>
      )}

      {/* Quick actions */}
      <div>
        <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>AÇÕES RÁPIDAS</p>
        <div className="flex flex-col gap-2">
          {[
            { tab: 'treino', icon: Dumbbell, label: 'Registrar Treino', sub: 'Iniciar sessão de hoje', color: '#7c3aed', bg: 'rgba(124,58,237,0.08)', border: 'rgba(124,58,237,0.2)', iconColor: '#a78bfa' },
            { tab: 'agua', icon: Droplets, label: 'Registrar Água', sub: `${waterGlasses} de ${waterGoal} copos hoje`, color: '#3b82f6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)', iconColor: '#60a5fa' },
            { tab: 'macros', icon: Flame, label: 'Registrar Refeição', sub: 'Diário de nutrição', color: '#059669', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)', iconColor: '#34d399' },
            { tab: 'feed', icon: Zap, label: 'Ver Feed', sub: hasPartner ? `Posts de você e ${partner?.name?.split(' ')[0]}` : 'Seus posts', color: '#ec4899', bg: 'rgba(236,72,153,0.08)', border: 'rgba(236,72,153,0.2)', iconColor: '#f472b6' },
          ].map(({ tab, icon: Icon, label, sub, bg, border, iconColor }) => (
            <button key={tab} onClick={() => onNavigate(tab)}
              className="flex items-center gap-3 p-4 rounded-xl text-left transition-all active:scale-98"
              style={{ background: bg, border: `1px solid ${border}` }}>
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${iconColor}20` }}>
                <Icon size={18} style={{ color: iconColor }} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{label}</p>
                <p className="text-xs" style={{ color: '#6b7280' }}>{sub}</p>
              </div>
              <Zap size={14} style={{ color: iconColor }} />
            </button>
          ))}
        </div>
      </div>

      {/* Logout */}
      <button onClick={logout} className="text-xs text-center py-2" style={{ color: '#374151' }}>
        Sair da conta
      </button>
    </div>
  )
}
