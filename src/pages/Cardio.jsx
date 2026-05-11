import { useState, useEffect } from 'react'
import { API_ORIGIN } from '../api/client'
import { Flame, Plus, Trash2, ChevronDown, ChevronUp, Activity, Clock, Zap } from 'lucide-react'
import { toast } from '../components/Toast'

const CARDIO_TYPES = [
  { id: 'caminhada',   label: 'Caminhada',   emoji: '🚶' },
  { id: 'corrida',     label: 'Corrida',     emoji: '🏃' },
  { id: 'bike',        label: 'Bike',        emoji: '🚴' },
  { id: 'eliptico',    label: 'Elíptico',    emoji: '⚙️' },
  { id: 'esteira',     label: 'Esteira',     emoji: '🏃' },
  { id: 'natacao',     label: 'Natação',     emoji: '🏊' },
  { id: 'hiit',        label: 'HIIT',        emoji: '⚡' },
  { id: 'corda',       label: 'Pular Corda', emoji: '🪢' },
  { id: 'remo',        label: 'Remo',        emoji: '🚣' },
  { id: 'outro',       label: 'Outro',       emoji: '🏅' },
]

const INTENSITY = [
  { id: 'light',    label: 'Leve',     color: '#34d399', desc: '~60% FC máx' },
  { id: 'moderate', label: 'Moderado', color: '#f59e0b', desc: '~70-80% FC máx' },
  { id: 'intense',  label: 'Intenso',  color: '#ef4444', desc: '~85%+ FC máx' },
]

const DURATIONS = [15, 20, 30, 40, 45, 60, 75, 90]

function today() { return new Date().toISOString().slice(0, 10) }

function estimateKcal(minutes, intensity) {
  const rate = intensity === 'light' ? 5 : intensity === 'intense' ? 11 : 8
  return Math.round(minutes * rate)
}

function formatDate(d) {
  const date = new Date(d + 'T12:00:00')
  return date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function Cardio() {
  const [sessions, setSessions] = useState([])
  const [history, setHistory] = useState([])
  const [recommendation, setRecommendation] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [showRec, setShowRec] = useState(false)
  const [loading, setLoading] = useState(true)

  // Form state
  const [type, setType] = useState('corrida')
  const [duration, setDuration] = useState(30)
  const [intensity, setIntensity] = useState('moderate')
  const [saving, setSaving] = useState(false)

  const token = localStorage.getItem('gym_token')
  const headers = { Authorization: `Bearer ${token}` }

  async function load() {
    setLoading(true)
    try {
      const [todaySessions, hist, anamnese] = await Promise.all([
        fetch(`${API_ORIGIN}/api/cardio?date=${today()}`, { headers }).then(r => r.json()),
        fetch(`${API_ORIGIN}/api/cardio/history?days=14`, { headers }).then(r => r.json()),
        fetch(`${API_ORIGIN}/api/anamnese/latest`, { headers }).then(r => r.ok ? r.json() : null),
      ])
      setSessions(todaySessions || [])
      setHistory(hist || [])
      if (anamnese?.cardio) setRecommendation(anamnese.cardio)
    } catch (err) {
      toast(err.message || 'Erro ao carregar dados', 'error')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function addSession() {
    setSaving(true)
    try {
      const res = await fetch(`${API_ORIGIN}/api/cardio`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today(), type, duration_minutes: duration, intensity }),
      })
      if (res.ok) {
        setShowAdd(false)
        await load()
      }
    } catch (err) {
      toast(err.message || 'Erro ao salvar sessão', 'error')
    }
    setSaving(false)
  }

  async function deleteSession(id) {
    if (!window.confirm('Tem certeza?')) return
    try {
      await fetch(`${API_ORIGIN}/api/cardio/${id}`, { method: 'DELETE', headers })
      await load()
    } catch (err) {
      toast(err.message || 'Erro ao excluir sessão', 'error')
    }
  }

  // Group history by date (excluding today)
  const todayStr = today()
  const histByDate = history.filter(s => s.date !== todayStr).reduce((acc, s) => {
    if (!acc[s.date]) acc[s.date] = []
    acc[s.date].push(s)
    return acc
  }, {})

  const weeklyMinutes = history
    .filter(s => new Date(s.date) >= new Date(Date.now() - 7 * 86400000))
    .reduce((a, s) => a + s.duration_minutes, 0)
  const weeklyKcal = history
    .filter(s => new Date(s.date) >= new Date(Date.now() - 7 * 86400000))
    .reduce((a, s) => a + (s.calories_burned || 0), 0)

  const intColor = (i) => INTENSITY.find(x => x.id === i)?.color || '#6b7280'
  const typeLabel = (t) => CARDIO_TYPES.find(x => x.id === t)?.label || t
  const typeEmoji = (t) => CARDIO_TYPES.find(x => x.id === t)?.emoji || '🏅'

  if (loading) return (
    <div className="flex justify-center py-20">
      <div className="w-8 h-8 rounded-full border-2 animate-spin" style={{ borderColor: '#ef4444', borderTopColor: 'transparent' }} />
    </div>
  )

  return (
    <div className="flex flex-col gap-4">

      {/* Header */}
      <div className="rounded-2xl p-4" style={{ background: 'linear-gradient(135deg, rgba(239,68,68,0.1), rgba(239,68,68,0.03))', border: '1px solid rgba(239,68,68,0.25)' }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)' }}>
            <Activity size={20} style={{ color: '#ef4444' }} />
          </div>
          <div>
            <h1 className="text-base font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#ef4444' }}>CARDIO</h1>
            <p className="text-xs" style={{ color: '#6b7280' }}>Registro de atividade cardiovascular</p>
          </div>
        </div>
        {/* Weekly stats */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
            <p className="text-xs mb-1" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>ESSA SEMANA</p>
            <p className="font-bold" style={{ color: '#ef4444', fontFamily: 'Orbitron, sans-serif', fontSize: 18 }}>{weeklyMinutes}<span className="text-xs ml-1" style={{ color: '#6b7280' }}>min</span></p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
            <p className="text-xs mb-1" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>QUEIMADO</p>
            <p className="font-bold" style={{ color: '#f97316', fontFamily: 'Orbitron, sans-serif', fontSize: 18 }}>{weeklyKcal}<span className="text-xs ml-1" style={{ color: '#6b7280' }}>kcal</span></p>
          </div>
        </div>
      </div>

      {/* Recommendation from anamnese */}
      {recommendation && (
        <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${recommendation.recommended ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.08)'}` }}>
          <button onClick={() => setShowRec(v => !v)}
            className="w-full flex items-center justify-between p-3"
            style={{ background: recommendation.recommended ? 'rgba(239,68,68,0.06)' : 'rgba(255,255,255,0.02)' }}>
            <div className="flex items-center gap-2">
              <Zap size={14} style={{ color: recommendation.recommended ? '#ef4444' : '#6b7280' }} />
              <span className="text-xs font-bold uppercase tracking-widest" style={{ color: recommendation.recommended ? '#ef4444' : '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
                Recomendação dos Analistas
              </span>
            </div>
            {showRec ? <ChevronUp size={14} style={{ color: '#6b7280' }} /> : <ChevronDown size={14} style={{ color: '#6b7280' }} />}
          </button>
          {showRec && (
            <div className="p-3 space-y-2" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <p className="text-xs leading-relaxed" style={{ color: '#94a3b8' }}>{recommendation.reason}</p>
              {recommendation.recommended && recommendation.protocol?.map((p, i) => (
                <div key={i} className="rounded-lg p-3" style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.12)' }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold" style={{ color: '#fca5a5' }}>{p.type}</span>
                    <div className="flex items-center gap-2 text-xs" style={{ color: '#6b7280' }}>
                      <span>{p.duration_minutes}min</span>
                      <span className="px-1.5 py-0.5 rounded-full text-xs" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>{p.intensity}</span>
                    </div>
                  </div>
                  {p.timing && <p className="text-xs" style={{ color: '#f59e0b' }}>⏱ {p.timing}</p>}
                  {p.notes && <p className="text-xs mt-1" style={{ color: '#6b7280' }}>{p.notes}</p>}
                </div>
              ))}
              {recommendation.recommended && (
                <p className="text-xs text-center" style={{ color: '#4b5563' }}>{recommendation.sessions_per_week}x/semana recomendado</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Today */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Hoje</p>
          <button onClick={() => setShowAdd(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold"
            style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', color: '#ef4444' }}>
            <Plus size={13} /> Registrar
          </button>
        </div>

        {/* Add form */}
        {showAdd && (
          <div className="rounded-xl p-4 mb-3 space-y-4" style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.2)' }}>

            {/* Type */}
            <div>
              <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Tipo</p>
              <div className="flex flex-wrap gap-1.5">
                {CARDIO_TYPES.map(ct => (
                  <button key={ct.id} onClick={() => setType(ct.id)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: type === ct.id ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${type === ct.id ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.08)'}`,
                      color: type === ct.id ? '#fca5a5' : '#6b7280',
                    }}>
                    {ct.emoji} {ct.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Duration */}
            <div>
              <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Duração</p>
              <div className="flex flex-wrap gap-1.5">
                {DURATIONS.map(d => (
                  <button key={d} onClick={() => setDuration(d)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                    style={{
                      background: duration === d ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${duration === d ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.08)'}`,
                      color: duration === d ? '#fca5a5' : '#6b7280',
                      fontFamily: 'Orbitron, sans-serif',
                    }}>
                    {d}min
                  </button>
                ))}
              </div>
            </div>

            {/* Intensity */}
            <div>
              <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Intensidade</p>
              <div className="flex gap-2">
                {INTENSITY.map(iv => (
                  <button key={iv.id} onClick={() => setIntensity(iv.id)}
                    className="flex-1 py-2 rounded-xl text-xs font-bold transition-all"
                    style={{
                      background: intensity === iv.id ? `${iv.color}20` : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${intensity === iv.id ? iv.color : 'rgba(255,255,255,0.08)'}`,
                      color: intensity === iv.id ? iv.color : '#6b7280',
                    }}>
                    {iv.label}
                    <p className="text-xs mt-0.5 font-normal" style={{ color: intensity === iv.id ? iv.color : '#4b5563', opacity: 0.8 }}>{iv.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Preview & confirm */}
            <div className="flex items-center justify-between px-3 py-2 rounded-xl" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
              <span className="text-xs" style={{ color: '#94a3b8' }}>~{estimateKcal(duration, intensity)} kcal estimado</span>
              <button onClick={addSession} disabled={saving}
                className="px-4 py-1.5 rounded-xl text-xs font-bold"
                style={{ background: 'linear-gradient(135deg, #ef4444, #f97316)', color: '#fff', opacity: saving ? 0.6 : 1 }}>
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        )}

        {sessions.length === 0 ? (
          <div className="flex flex-col items-center py-8 gap-2">
            <Activity size={28} style={{ color: '#1f2937' }} />
            <p className="text-xs" style={{ color: '#374151' }}>Nenhum cardio registrado hoje</p>
          </div>
        ) : sessions.map(s => (
          <SessionCard key={s.id} session={s} onDelete={() => deleteSession(s.id)}
            typeLabel={typeLabel} typeEmoji={typeEmoji} intColor={intColor} />
        ))}
      </div>

      {/* History */}
      {Object.keys(histByDate).length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Histórico (14 dias)</p>
          <div className="space-y-3">
            {Object.entries(histByDate).map(([date, daySessions]) => (
              <div key={date}>
                <p className="text-xs mb-1.5 capitalize" style={{ color: '#4b5563' }}>{formatDate(date)}</p>
                <div className="space-y-1.5">
                  {daySessions.map(s => (
                    <SessionCard key={s.id} session={s} onDelete={() => deleteSession(s.id)}
                      typeLabel={typeLabel} typeEmoji={typeEmoji} intColor={intColor} compact />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function SessionCard({ session: s, onDelete, typeLabel, typeEmoji, intColor, compact }) {
  const ic = intColor(s.intensity)
  return (
    <div className="flex items-center justify-between px-3 py-2.5 rounded-xl"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
      <div className="flex items-center gap-3">
        <span style={{ fontSize: 20 }}>{typeEmoji(s.type)}</span>
        <div>
          <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{typeLabel(s.type)}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="flex items-center gap-1 text-xs" style={{ color: '#6b7280' }}>
              <Clock size={10} /> {s.duration_minutes}min
            </span>
            <span className="text-xs px-1.5 py-0.5 rounded-full"
              style={{ background: `${ic}18`, color: ic, border: `1px solid ${ic}40`, fontSize: 10 }}>
              {s.intensity === 'light' ? 'Leve' : s.intensity === 'intense' ? 'Intenso' : 'Moderado'}
            </span>
            {s.calories_burned > 0 && (
              <span className="flex items-center gap-1 text-xs" style={{ color: '#f97316' }}>
                <Flame size={10} /> {s.calories_burned}kcal
              </span>
            )}
          </div>
        </div>
      </div>
      <button onClick={onDelete} className="p-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.08)' }}>
        <Trash2 size={13} style={{ color: '#4b5563' }} />
      </button>
    </div>
  )
}
