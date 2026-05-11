import { useState, useEffect } from 'react'
import { API_ORIGIN, api } from '../api/client'
import { toast } from '../components/Toast'
import {
  Heart, Dumbbell, Target, Zap, ChevronRight, ChevronDown, ChevronUp,
  CheckCircle, Clock, RotateCcw, ImageIcon, UtensilsCrossed, FileText,
  TrendingUp, AlertTriangle,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { fetchExerciseImage } from '../utils/exerciseImage'

// ─── small helpers ────────────────────────────────────────────────────────────

const WEEKDAY_LABELS = { seg: 'Seg', ter: 'Ter', qua: 'Qua', qui: 'Qui', sex: 'Sex', sab: 'Sáb', dom: 'Dom' }

function gramsToDisplay(grams, name) {
  const n = (name || '').toLowerCase()
  if (/\bovo\b|\bovos\b|ovo de/.test(n)) return `${Math.round(grams / 50)} un.`
  if (/leite|suco|água|agua|iogurte líquido|bebida|isotônico|café|chá|cha|refrigerante|achocolatado|caldo|óleo|azeite|oleo|creme de leite|molho/.test(n)) return `${grams}ml`
  return `${grams}g`
}
const SCHEDULE_COLOR = (v) => {
  if (!v || v === 'descanso') return { bg: 'rgba(255,255,255,0.04)', border: 'rgba(255,255,255,0.08)', color: '#374151' }
  if (v.startsWith('upper')) return { bg: 'rgba(124,58,237,0.1)', border: 'rgba(124,58,237,0.3)', color: '#a78bfa' }
  return { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.3)', color: '#60a5fa' }
}

function Pill({ children, active, color = '#7c3aed', onClick }) {
  return (
    <button onClick={onClick}
      className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
      style={{
        background: active ? `${color}22` : 'rgba(255,255,255,0.04)',
        border: `1px solid ${active ? color : 'rgba(255,255,255,0.08)'}`,
        color: active ? color : '#6b7280',
      }}>
      {children}
    </button>
  )
}

function Slider({ label, value, min, max, step = 1, onChange, format }) {
  return (
    <div>
      <div className="flex justify-between mb-2">
        <span className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>{label}</span>
        <span className="text-sm font-bold" style={{ color: '#a78bfa', fontFamily: 'Orbitron, sans-serif' }}>
          {format ? format(value) : value}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full" />
    </div>
  )
}

function StepHeader({ icon: Icon, title, subtitle, color }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: `${color}20`, border: `1px solid ${color}40` }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <h2 className="text-base font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color }}>
          {title}
        </h2>
        <p className="text-xs" style={{ color: '#6b7280' }}>{subtitle}</p>
      </div>
    </div>
  )
}

// ─── Result sub-components (kept for reference) ───────────────────────────────

function ExerciseCard({ ex }) {
  const [open, setOpen] = useState(false)
  const [imgUrls, setImgUrls] = useState(null)
  const [frameIdx, setFrameIdx] = useState(0)
  const [imgLoading, setImgLoading] = useState(false)

  const handleOpen = () => {
    const next = !open
    setOpen(next)
    if (next && imgUrls === null && !imgLoading) {
      setImgLoading(true)
      fetchExerciseImage(ex.name).then(urls => {
        setImgUrls(urls || [])
        setImgLoading(false)
      })
    }
  }

  useEffect(() => {
    if (!open || !imgUrls || imgUrls.length < 2) return
    const interval = setInterval(() => setFrameIdx(i => (i + 1) % imgUrls.length), 800)
    return () => clearInterval(interval)
  }, [open, imgUrls])

  return (
    <div className="rounded-xl overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
      <button onClick={handleOpen}
        className="w-full flex items-center gap-3 p-3 text-left">
        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{ex.name}</p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-xs font-bold" style={{ color: '#a78bfa', fontFamily: 'Orbitron, sans-serif' }}>
              {ex.sets}×{ex.rep_range}
            </span>
            {ex.rpe && (
              <span className="text-xs px-1.5 py-0.5 rounded"
                style={{ background: 'rgba(124,58,237,0.15)', color: '#c4b5fd' }}>
                RPE {ex.rpe}
              </span>
            )}
            {ex.rest_seconds && (
              <span className="flex items-center gap-1 text-xs" style={{ color: '#4b5563' }}>
                <Clock size={10} /> {ex.rest_seconds >= 60 ? `${ex.rest_seconds / 60}min` : `${ex.rest_seconds}s`}
              </span>
            )}
          </div>
        </div>
        {open ? <ChevronUp size={14} style={{ color: '#4b5563' }} /> : <ChevronDown size={14} style={{ color: '#4b5563' }} />}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>

          {/* Imagem animada de execução */}
          {imgLoading && (
            <div className="flex items-center justify-center py-4">
              <div className="w-5 h-5 rounded-full border-2 animate-spin"
                style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
            </div>
          )}
          {!imgLoading && imgUrls?.length > 0 && (
            <div className="relative rounded-lg overflow-hidden" style={{ border: '1px solid rgba(124,58,237,0.2)' }}>
              <img src={imgUrls[frameIdx]} alt={ex.name}
                style={{ width: '100%', maxHeight: 200, objectFit: 'cover', display: 'block', background: '#0a0a1f' }} />
              {imgUrls.length > 1 && (
                <div className="absolute bottom-2 right-2 flex gap-1">
                  {imgUrls.map((_, i) => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full"
                      style={{ background: i === frameIdx ? '#a78bfa' : 'rgba(255,255,255,0.3)' }} />
                  ))}
                </div>
              )}
            </div>
          )}

          {ex.progression && (
            <div className="rounded-lg p-2.5" style={{ background: 'rgba(52,211,153,0.06)', border: '1px solid rgba(52,211,153,0.15)' }}>
              <p className="text-xs font-semibold mb-0.5" style={{ color: '#34d399' }}>Progressão</p>
              <p className="text-xs" style={{ color: '#94a3b8' }}>{ex.progression}</p>
            </div>
          )}
          {ex.notes && (
            <div className="rounded-lg p-2.5" style={{ background: 'rgba(96,165,250,0.06)', border: '1px solid rgba(96,165,250,0.15)' }}>
              <p className="text-xs font-semibold mb-0.5" style={{ color: '#60a5fa' }}>Técnica</p>
              <p className="text-xs" style={{ color: '#94a3b8' }}>{ex.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function DayCard({ dayKey, dayData, label, isRest }) {
  const [open, setOpen] = useState(false)
  if (isRest) return (
    <div className="p-3 rounded-xl text-center"
      style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <p className="text-xs" style={{ color: '#374151' }}>DESCANSO</p>
    </div>
  )
  const isUpper = dayKey?.startsWith('upper')
  const color = isUpper ? '#a78bfa' : '#60a5fa'
  return (
    <div className="rounded-xl overflow-hidden"
      style={{ border: `1px solid ${isUpper ? 'rgba(124,58,237,0.25)' : 'rgba(59,130,246,0.25)'}` }}>
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-3 text-left"
        style={{ background: isUpper ? 'rgba(124,58,237,0.08)' : 'rgba(59,130,246,0.08)' }}>
        <div>
          <p className="text-sm font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color, fontSize: 11 }}>{label}</p>
          <p className="text-xs mt-0.5" style={{ color: '#6b7280' }}>
            {dayData?.exercises?.length || 0} exercícios
          </p>
        </div>
        {open ? <ChevronUp size={14} style={{ color }} /> : <ChevronDown size={14} style={{ color }} />}
      </button>
      {open && dayData?.exercises && (
        <div className="p-2 space-y-2"
          style={{ background: 'rgba(0,0,0,0.2)' }}>
          {dayData.exercises.map((ex, i) => <ExerciseCard key={i} ex={ex} />)}
        </div>
      )}
    </div>
  )
}

function MealCard({ meal }) {
  const [open, setOpen] = useState(false)
  const totalKcal = meal.foods?.reduce((s, f) => s + (f.kcal || 0), 0) || meal.target_calories || 0
  const totalProt = meal.foods?.reduce((s, f) => s + (f.protein_g || 0), 0) || meal.target_protein_g || 0
  return (
    <div className="rounded-xl overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between p-3 text-left">
        <div>
          <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{meal.name}</p>
          <p className="text-xs" style={{ color: '#6b7280' }}>
            {meal.time} · {Math.round(totalKcal)} kcal · {Math.round(totalProt)}g prot
          </p>
        </div>
        {open ? <ChevronUp size={14} style={{ color: '#4b5563' }} /> : <ChevronDown size={14} style={{ color: '#4b5563' }} />}
      </button>
      {open && meal.foods && (
        <div className="px-3 pb-3 space-y-1.5" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          {meal.foods.map((f, i) => (
            <div key={i} className="flex items-center justify-between py-1">
              <span className="text-xs" style={{ color: '#94a3b8' }}>{f.name}</span>
              <div className="flex gap-3 text-xs" style={{ color: '#6b7280' }}>
                <span>{gramsToDisplay(f.grams, f.name)}</span>
                <span style={{ color: '#a78bfa' }}>{Math.round(f.protein_g || 0)}p</span>
                <span style={{ color: '#60a5fa' }}>{Math.round(f.carbs_g || 0)}c</span>
                <span style={{ color: '#f59e0b' }}>{Math.round(f.kcal || 0)} kcal</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

const STEPS = ['Saúde', 'Treino', 'Objetivo', 'Alimentação', 'Relato']
const ESTIMATED_SECONDS = 90
const LOADING_MSGS = [
  'Enviando avaliação...',
  'Analisando seu perfil...',
  'Calculando macros ideais...',
  'Elaborando protocolo de treino...',
  'Montando seu plano alimentar...',
  'Quase pronto...',
]

export default function Anamnese({ onNavigate, onDone }) {
  const { user } = useAuth()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    injuries: '',
    sleep_hours: 7,
    stress_level: 3,
    work_type: 'sedentary',
    experience_level: 'intermediate',
    experience_years: 2,
    days_available: 5,
    equipment: 'full_gym',
    primary_goal: 'hypertrophy',
    target_weight_kg: user?.weight_kg || '',
    goal_description: '',
    time_expectation: '',
    lifestyle_description: '',
    food_likes: '',
    food_dislikes: '',
    monthly_budget: '',
    hunger_difficulty: 'moderate',
    supplements: [],
  })
  const [loading, setLoading] = useState(false)
  const [initLoading, setInitLoading] = useState(true)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [result, setResult] = useState(null)
  const [anamneseStatus, setAnamneseStatus] = useState(null)
  const [activeTab, setActiveTab] = useState('program')
  const [hardcoreMode, setHardcoreMode] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MSGS[0])

  // Load existing anamnese results on mount
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await api.anamnese.latest()
        if (cancelled || !data) return
        setAnamneseStatus(data.status)
        if (data.status === 'done') {
          setResult({
            analysis: data.analysis,
            body_assessment: data.body_assessment,
            program: data.program,
            diet: data.diet,
            transformation_study: data.transformation_study,
            supplements: data.supplements,
            cardio: data.cardio,
          })
        }
      } catch (err) {
        if (!cancelled) toast('Não foi possível carregar sua avaliação.', 'error')
      } finally {
        if (!cancelled) setInitLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  // Timer for loading screen
  useEffect(() => {
    if (!loading) { setElapsed(0); setLoadingMsg(LOADING_MSGS[0]); return }
    setLoadingMsg(LOADING_MSGS[0])
    const timer = setInterval(() => setElapsed(e => e + 1), 1000)
    let msgIdx = 0
    const msgs = setInterval(() => {
      msgIdx = (msgIdx + 1) % LOADING_MSGS.length
      setLoadingMsg(LOADING_MSGS[msgIdx])
    }, 4000)
    return () => { clearInterval(timer); clearInterval(msgs) }
  }, [loading])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function generate() {
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('gym_token')
      const res = await fetch(`${API_ORIGIN}/api/anamnese/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erro do servidor')
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // ── Determine which view to show ─────────────────────────────────────────────
  let activeView = 'form'
  if (initLoading) activeView = 'initLoading'
  else if (!sent && anamneseStatus === 'pending') activeView = 'pending'
  else if (sent) activeView = 'sent'
  else if (loading) activeView = 'loading'
  else if (result) activeView = 'result'

  // ── Single return — prevents iOS black flash between state transitions ────────
  return (
    <div style={{ width: '100%' }}>

  {/* ── Initial loading ──────────────────────────────────────────────────────── */}
  {activeView === 'initLoading' && (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
    </div>
  )}

  {/* ── Pending: waiting for team (returning user) ──────────────────────────── */}
  {activeView === 'pending' && (
    <div className="flex flex-col items-center justify-center fade-in-up" style={{ minHeight: '70vh', gap: 24, padding: '0 20px', textAlign: 'center' }}>
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
        style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)' }}>
        <div className="w-7 h-7 rounded-full border-2 animate-spin"
          style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
      </div>
      <div>
        <h2 className="text-lg font-bold mb-2" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
          AGUARDANDO EQUIPE
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: '#94a3b8' }}>
          Sua avaliação foi enviada. Os profissionais estão montando seu protocolo personalizado.
        </p>
      </div>
      <div className="rounded-2xl p-5 w-full"
        style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.18)' }}>
        <p className="text-sm leading-relaxed" style={{ color: '#d1d5db', lineHeight: 1.7 }}>
          Assim que concluírem, basta{' '}
          <span style={{ color: '#a78bfa', fontWeight: 600 }}>voltar no app e entrar novamente</span>{' '}
          — seu treino, dieta e análise completa estarão disponíveis aqui.
        </p>
        <p className="text-xs mt-3" style={{ color: '#6b7280' }}>
          🕐 Atendimento: <span style={{ color: '#34d399' }}>9h às 2h</span>
        </p>
      </div>
      <button onClick={() => { onDone?.('pending'); onNavigate?.('home') }}
        className="w-full py-3.5 rounded-xl font-bold text-sm"
        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9ca3af', fontFamily: 'Orbitron, sans-serif', letterSpacing: '0.08em' }}>
        IR PARA O INÍCIO
      </button>
    </div>
  )}

  {/* ── Sent screen ───────────────────────────────────────────────────────────── */}
  {activeView === 'sent' && (
    <div className="flex flex-col items-center justify-center fade-in-up" style={{ minHeight: '75vh', gap: 28, padding: '0 20px', textAlign: 'center' }}>
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', boxShadow: '0 0 40px rgba(124,58,237,0.35)' }}>
        <CheckCircle size={32} color="#fff" />
      </div>
      <div>
        <h2 className="text-lg font-bold mb-2" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
          AVALIAÇÃO ENVIADA
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: '#94a3b8' }}>
          Suas informações foram enviadas para nossa equipe de especialistas.
        </p>
      </div>
      <div className="rounded-2xl p-5 w-full"
        style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.18)' }}>
        <p className="text-sm leading-relaxed" style={{ color: '#d1d5db', lineHeight: 1.7 }}>
          Assim que os profissionais concluírem, basta{' '}
          <span style={{ color: '#a78bfa', fontWeight: 600 }}>voltar no app e entrar novamente</span>{' '}
          se precisar — seu treino e dieta estarão prontos.
        </p>
        <p className="text-xs mt-3" style={{ color: '#6b7280' }}>
          🕐 Atendimento: <span style={{ color: '#34d399' }}>9h às 2h</span>
        </p>
      </div>
      <button onClick={() => { onDone?.('pending'); onNavigate?.('home') }}
        className="w-full py-3.5 rounded-xl font-bold text-sm"
        style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', fontFamily: 'Orbitron, sans-serif', letterSpacing: '0.08em', boxShadow: '0 0 20px rgba(124,58,237,0.3)' }}>
        IR PARA O INÍCIO
      </button>
    </div>
  )}

  {/* ── Loading placeholder (brief, while request is sent) ────────────────────── */}
  {activeView === 'loading' && (
    <div className="flex flex-col items-center justify-center fade-in-up" style={{ minHeight: '75vh', gap: 28, padding: '0 8px' }}>
      {/* Team badge */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#34d399' }} />
          <span className="text-xs uppercase tracking-widest font-semibold" style={{ color: '#34d399', fontFamily: 'Rajdhani, sans-serif' }}>
            EQUIPE EM ANÁLISE
          </span>
        </div>
        <h2 className="text-base font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
          AVALIAÇÃO EM ANDAMENTO
        </h2>
        <p className="text-xs mt-1" style={{ color: '#4b5563' }}>Nossos especialistas estão analisando seu perfil completo</p>
      </div>

      {/* Specialists */}
      <div className="flex flex-col gap-2 w-full" style={{ maxWidth: 280 }}>
        {[
          { role: 'Fisiologista do Exercício', status: 'Analisando composição corporal' },
          { role: 'Nutricionista Esportivo', status: 'Calculando macros e calorias' },
          { role: 'Preparador Físico', status: 'Elaborando protocolo de treino' },
        ].map((s, i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-xl"
            style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.12)' }}>
            <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.25)' }}>
              <span className="text-xs font-bold" style={{ color: '#a78bfa' }}>{i + 1}</span>
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: '#d1d5db' }}>{s.role}</p>
              <p className="text-xs" style={{ color: '#4b5563' }}>{s.status}</p>
            </div>
            <div className="ml-auto w-3 h-3 rounded-full border-2 animate-spin flex-shrink-0"
              style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
          </div>
        ))}
      </div>

      {/* Current status */}
      <p className="text-xs text-center" style={{ color: '#6b7280', minHeight: 18 }}>{loadingMsg}</p>

      {/* Timer */}
      <div className="flex flex-col items-center gap-2 w-full" style={{ maxWidth: 280 }}>
        {/* Progress bar */}
        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(124,58,237,0.12)' }}>
          <div className="h-full rounded-full transition-all duration-1000"
            style={{
              width: `${Math.min((elapsed / ESTIMATED_SECONDS) * 100, 98)}%`,
              background: elapsed > ESTIMATED_SECONDS
                ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
                : 'linear-gradient(90deg, #7c3aed, #3b82f6)',
            }} />
        </div>

        {/* Time display */}
        <div className="flex items-center justify-between w-full px-1">
          {/* Elapsed */}
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: '#34d399' }} />
            <span className="text-xs font-mono" style={{ color: '#4b5563' }}>
              {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
            </span>
          </div>

          {/* Remaining or over */}
          <span className="text-xs font-mono" style={{
            color: elapsed > ESTIMATED_SECONDS ? '#f59e0b' : '#374151'
          }}>
            {elapsed > ESTIMATED_SECONDS
              ? 'finalizando...'
              : `~${String(Math.floor(Math.max(ESTIMATED_SECONDS - elapsed, 0) / 60)).padStart(2, '0')}:${String(Math.max(ESTIMATED_SECONDS - elapsed, 0) % 60).padStart(2, '0')} restante`
            }
          </span>
        </div>

        <p className="text-xs text-center" style={{ color: '#1f2937', fontSize: 10 }}>
          Tempo estimado: ~{Math.floor(ESTIMATED_SECONDS / 60)}min {ESTIMATED_SECONDS % 60}s
        </p>
      </div>
    </div>
  )}

  {/* ── Result screen ─────────────────────────────────────────────────────────── */}
  {activeView === 'result' && (() => {
    const prog = result?.program
    const diet = result?.diet
    const body = result?.body_assessment
    const daysByKey = Object.fromEntries((prog?.days || []).map(d => [d.key, d]))
    return (
      <div className="flex flex-col gap-4 fade-in-up">
        {/* Header */}
        <div className="rounded-2xl p-5"
          style={{ background: 'linear-gradient(135deg, #1a0a3a, #0a0a1f, #0a1a3a)', border: '1px solid rgba(124,58,237,0.3)' }}>
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle size={20} style={{ color: '#34d399' }} />
            <h1 className="text-lg font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
              PROTOCOLO GERADO
            </h1>
          </div>
          {prog && (
            <p className="text-xs" style={{ color: '#94a3b8' }}>
              {prog.name} · {prog.duration_weeks} semanas · {prog.days_per_week}×/semana
            </p>
          )}
        </div>

        {/* Analysis */}
        {result.analysis && (
          <div className="rounded-xl p-4"
            style={{ background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.2)', fontFamily: 'monospace' }}>
            <p className="text-xs font-bold mb-2" style={{ color: '#a78bfa' }}>[ ANÁLISE DO SISTEMA ]</p>
            <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: '#94a3b8' }}>
              {result.analysis}
            </p>
          </div>
        )}

        {/* Body assessment */}
        {body && (
          <div className="rounded-xl p-4 space-y-3"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Avaliação Corporal
            </p>
            {body.estimated_bf_pct && (
              <div className="flex justify-between text-sm">
                <span style={{ color: '#94a3b8' }}>Gordura corporal estimada</span>
                <span className="font-bold" style={{ color: '#a78bfa', fontFamily: 'Orbitron, sans-serif', fontSize: 13 }}>
                  {body.estimated_bf_pct}
                </span>
              </div>
            )}
            {body.strengths?.length > 0 && (
              <div>
                <p className="text-xs mb-1" style={{ color: '#34d399' }}>Pontos fortes</p>
                <div className="flex flex-wrap gap-1">
                  {body.strengths.map((s, i) => (
                    <span key={i} className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.2)', color: '#6ee7b7' }}>
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {body.priority_areas?.length > 0 && (
              <div>
                <p className="text-xs mb-1" style={{ color: '#f59e0b' }}>Áreas prioritárias</p>
                <div className="flex flex-wrap gap-1">
                  {body.priority_areas.map((s, i) => (
                    <span key={i} className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', color: '#fbbf24' }}>
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {body.posture_notes && (
              <p className="text-xs" style={{ color: '#6b7280' }}>
                <span style={{ color: '#60a5fa' }}>Postura: </span>{body.posture_notes}
              </p>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1.5">
          {[
            { key: 'program', label: '🏋️ TREINO' },
            { key: 'diet', label: '🍗 DIETA' },
            { key: 'supplements', label: '💊 SUPLEM.' },
            { key: 'cardio', label: '🏃 CARDIO' },
            { key: 'transformation', label: '📊 ESTUDO' },
          ].map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className="flex-1 py-2 rounded-xl text-xs font-semibold"
              style={{
                background: activeTab === t.key ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.03)',
                border: `1px solid ${activeTab === t.key ? 'rgba(124,58,237,0.4)' : 'rgba(255,255,255,0.07)'}`,
                color: activeTab === t.key ? '#a78bfa' : '#6b7280',
                fontFamily: 'Rajdhani, sans-serif',
                letterSpacing: '0.06em',
              }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Program tab */}
        {activeTab === 'program' && prog && (
          <div className="space-y-3">
            {/* Weekly schedule grid */}
            <div className="grid grid-cols-7 gap-1">
              {Object.entries(prog.schedule || {}).map(([day, val]) => {
                const s = SCHEDULE_COLOR(val)
                const dayData = daysByKey[val]
                return (
                  <div key={day} className="rounded-lg p-1.5 text-center"
                    style={{ background: s.bg, border: `1px solid ${s.border}` }}>
                    <p className="text-xs font-bold" style={{ color: '#4b5563', fontSize: 9, fontFamily: 'Rajdhani, sans-serif' }}>
                      {WEEKDAY_LABELS[day]}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: s.color, fontSize: 8, fontFamily: 'Orbitron, sans-serif' }}>
                      {val === 'descanso' ? '—' : val?.replace('_', '\n').toUpperCase()}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* Day cards */}
            <div className="space-y-2">
              {prog.days?.map((day) => (
                <DayCard key={day.key} dayKey={day.key} dayData={day} label={day.label} isRest={false} />
              ))}
            </div>

            {/* Go to training */}
            <button onClick={() => { onDone?.('done'); onNavigate?.('treino') }}
              className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
                color: '#fff',
                fontFamily: 'Rajdhani, sans-serif',
                letterSpacing: '0.1em',
                boxShadow: '0 0 20px rgba(124,58,237,0.3)',
              }}>
              <Dumbbell size={16} /> VER MEU TREINO
            </button>
          </div>
        )}

        {/* Diet tab */}
        {activeTab === 'diet' && diet && (
          <div className="space-y-3">
            {/* Macro overview */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Calorias', value: diet.daily_calories, unit: 'kcal', color: '#f59e0b' },
                { label: 'Proteína', value: diet.protein_g, unit: 'g', color: '#a78bfa' },
                { label: 'Carbs', value: diet.carbs_g, unit: 'g', color: '#60a5fa' },
                { label: 'Gordura', value: diet.fat_g, unit: 'g', color: '#f472b6' },
              ].map(({ label, value, unit, color }) => (
                <div key={label} className="rounded-xl p-2 text-center"
                  style={{ background: `${color}10`, border: `1px solid ${color}25` }}>
                  <p className="text-xs mb-1" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif', fontSize: 9 }}>
                    {label.toUpperCase()}
                  </p>
                  <p className="font-bold" style={{ color, fontFamily: 'Orbitron, sans-serif', fontSize: 13 }}>
                    {Math.round(value)}
                  </p>
                  <p style={{ color: '#4b5563', fontSize: 9 }}>{unit}</p>
                </div>
              ))}
            </div>

            {diet.strategy && (
              <p className="text-xs leading-relaxed px-1" style={{ color: '#6b7280' }}>
                {diet.strategy}
              </p>
            )}

            {/* Meal cards */}
            <div className="space-y-2">
              {diet.meals?.map((meal, i) => <MealCard key={i} meal={meal} />)}
            </div>
          </div>
        )}

        {/* Supplements tab */}
        {activeTab === 'supplements' && (
          <div className="space-y-3">
            {result.supplements?.length > 0 ? result.supplements.map((s, i) => (
              <div key={i} className="rounded-xl p-4"
                style={{
                  background: s.priority === 'essencial' ? 'rgba(124,58,237,0.08)' : 'rgba(255,255,255,0.02)',
                  border: `1px solid ${s.priority === 'essencial' ? 'rgba(124,58,237,0.3)' : 'rgba(255,255,255,0.07)'}`,
                }}>
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="text-sm font-bold" style={{ color: s.priority === 'essencial' ? '#a78bfa' : '#d1d5db' }}>
                    {s.name}
                    {s.priority === 'essencial' && (
                      <span className="ml-2 text-xs px-1.5 py-0.5 rounded-full"
                        style={{ background: 'rgba(124,58,237,0.2)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)' }}>
                        ESSENCIAL
                      </span>
                    )}
                  </p>
                  <span className="text-xs font-mono flex-shrink-0" style={{ color: '#60a5fa' }}>{s.dose}</span>
                </div>
                {s.timing && <p className="text-xs" style={{ color: '#6b7280' }}>⏱ {s.timing}</p>}
                {s.reason && <p className="text-xs mt-1 leading-relaxed" style={{ color: '#94a3b8' }}>{s.reason}</p>}
              </div>
            )) : (
              <p className="text-xs text-center py-8" style={{ color: '#4b5563' }}>Recomendações de suplementos não disponíveis</p>
            )}
          </div>
        )}

        {/* Cardio tab */}
        {activeTab === 'cardio' && (
          <div className="space-y-3">
            {result.cardio ? (() => {
              const c = result.cardio
              return (
                <>
                  <div className="rounded-xl p-4" style={{
                    background: c.recommended ? 'rgba(239,68,68,0.06)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${c.recommended ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.07)'}`,
                  }}>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 rounded-full" style={{ background: c.recommended ? '#ef4444' : '#6b7280' }} />
                      <p className="text-xs font-bold uppercase tracking-widest"
                        style={{ color: c.recommended ? '#ef4444' : '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
                        {c.recommended ? `Cardio recomendado — ${c.sessions_per_week}x/semana` : 'Cardio não prioritário agora'}
                      </p>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: '#94a3b8' }}>{c.reason}</p>
                  </div>
                  {c.recommended && c.protocol?.map((p, i) => (
                    <div key={i} className="rounded-xl p-4" style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.15)' }}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-bold" style={{ color: '#fca5a5' }}>{p.type}</p>
                        <div className="flex gap-2 text-xs" style={{ color: '#6b7280' }}>
                          <span>{p.duration_minutes}min</span>
                          <span className="px-1.5 py-0.5 rounded-full"
                            style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>{p.intensity}</span>
                        </div>
                      </div>
                      {p.timing && <p className="text-xs mb-1" style={{ color: '#f59e0b' }}>⏱ {p.timing}</p>}
                      {p.notes && <p className="text-xs leading-relaxed" style={{ color: '#6b7280' }}>{p.notes}</p>}
                    </div>
                  ))}
                </>
              )
            })() : (
              <p className="text-xs text-center py-8" style={{ color: '#4b5563' }}>Recomendação de cardio não disponível</p>
            )}
          </div>
        )}

        {/* Transformation study tab */}
        {activeTab === 'transformation' && (
          <div className="space-y-3">
            {result.transformation_study ? (() => {
              const ts = result.transformation_study
              return (
                <>
                  {/* Timeline */}
                  {ts.realistic_timeline && (
                    <div className="rounded-xl p-4"
                      style={{ background: 'rgba(96,165,250,0.06)', border: '1px solid rgba(96,165,250,0.2)' }}>
                      <div className="flex items-center gap-2 mb-2">
                        <Clock size={14} style={{ color: '#60a5fa' }} />
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#60a5fa', fontFamily: 'Rajdhani, sans-serif' }}>PRAZO REALISTA</p>
                      </div>
                      <p className="text-sm leading-relaxed" style={{ color: '#94a3b8' }}>{ts.realistic_timeline}</p>
                    </div>
                  )}

                  {/* Projected description */}
                  {ts.projected_description && (
                    <div className="rounded-xl p-4"
                      style={{ background: 'rgba(167,139,250,0.06)', border: '1px solid rgba(167,139,250,0.2)' }}>
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingUp size={14} style={{ color: '#a78bfa' }} />
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#a78bfa', fontFamily: 'Rajdhani, sans-serif' }}>SEU CORPO AO FINAL</p>
                      </div>
                      <p className="text-sm leading-relaxed" style={{ color: '#94a3b8' }}>{ts.projected_description}</p>
                    </div>
                  )}

                  {/* Key milestones */}
                  {ts.key_milestones?.length > 0 && (
                    <div className="rounded-xl p-4"
                      style={{ background: 'rgba(52,211,153,0.04)', border: '1px solid rgba(52,211,153,0.15)' }}>
                      <div className="flex items-center gap-2 mb-3">
                        <CheckCircle size={14} style={{ color: '#34d399' }} />
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#34d399', fontFamily: 'Rajdhani, sans-serif' }}>MARCOS DE PROGRESSO</p>
                      </div>
                      <div className="space-y-2">
                        {ts.key_milestones.map((m, i) => (
                          <div key={i} className="flex items-start gap-2.5">
                            <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                              style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.3)' }}>
                              <span className="text-xs font-bold" style={{ color: '#34d399', fontSize: 9 }}>{i + 1}</span>
                            </div>
                            <p className="text-xs leading-relaxed" style={{ color: '#9ca3af' }}>{m}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Limiting factors */}
                  {ts.limiting_factors?.length > 0 && (
                    <div className="rounded-xl p-4"
                      style={{ background: 'rgba(245,158,11,0.04)', border: '1px solid rgba(245,158,11,0.15)' }}>
                      <div className="flex items-center gap-2 mb-3">
                        <AlertTriangle size={14} style={{ color: '#f59e0b' }} />
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#f59e0b', fontFamily: 'Rajdhani, sans-serif' }}>FATORES LIMITANTES</p>
                      </div>
                      <div className="space-y-1.5">
                        {ts.limiting_factors.map((f, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="text-xs mt-0.5 flex-shrink-0" style={{ color: '#d97706' }}>▸</span>
                            <p className="text-xs leading-relaxed" style={{ color: '#9ca3af' }}>{f}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )
            })() : (
              <p className="text-xs text-center py-6" style={{ color: '#4b5563' }}>
                Estudo de transformação não disponível nesta análise.
              </p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between">
          <button onClick={() => { setResult(null); setAnamneseStatus(null); setStep(0) }}
            className="flex items-center gap-1.5 text-xs py-2"
            style={{ color: '#374151' }}>
            <RotateCcw size={12} /> Refazer
          </button>
          {onDone && (
            <button onClick={() => { onDone?.('done'); onNavigate?.('home') }}
              className="text-xs py-2 px-3"
              style={{ color: '#4b5563' }}>
              Ir para o app →
            </button>
          )}
        </div>
      </div>
    )
  })()}

  {/* ── Form steps ────────────────────────────────────────────────────────────── */}
  {activeView === 'form' && (
    <div className="flex flex-col gap-4 fade-in-up">
      {/* Header */}
      <div className="text-center pb-2">
        <p className="text-xs uppercase tracking-widest mb-1" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>AVALIAÇÃO INICIAL</p>
        <h1 className="text-xl font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa', textShadow: '0 0 20px rgba(167,139,250,0.4)' }}>
          PROTOCOLO PERSONALIZADO
        </h1>
        <p className="text-xs mt-1.5 leading-relaxed" style={{ color: '#4b5563', maxWidth: 300, margin: '6px auto 0' }}>
          Responda com sinceridade — quanto mais detalhado, mais precisa será a análise da nossa equipe.
        </p>
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between mb-2">
          {STEPS.map((s, i) => (
            <div key={i} className="flex flex-col items-center gap-1 flex-1">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                style={{
                  background: i <= step ? 'linear-gradient(135deg,#7c3aed,#3b82f6)' : 'rgba(255,255,255,0.06)',
                  color: i <= step ? '#fff' : '#374151',
                  fontFamily: 'Orbitron, sans-serif',
                  fontSize: 10,
                }}>
                {i < step ? '✓' : i + 1}
              </div>
              <span style={{ fontSize: 9, color: i === step ? '#a78bfa' : '#374151', fontFamily: 'Rajdhani, sans-serif' }}>
                {s.toUpperCase()}
              </span>
            </div>
          ))}
        </div>
        <div className="h-0.5 rounded-full" style={{ background: 'rgba(124,58,237,0.1)' }}>
          <div className="h-full rounded-full transition-all duration-500"
            style={{ width: `${((step) / (STEPS.length - 1)) * 100}%`, background: 'linear-gradient(90deg,#7c3aed,#3b82f6)' }} />
        </div>
      </div>

      {/* Step 0 — Saúde */}
      {step === 0 && (
        <div className="flex flex-col gap-5">
          <StepHeader icon={Heart} title="ANÁLISE DE SAÚDE" subtitle="Histórico e estilo de vida" color="#f472b6" />

          <div>
            <label className="text-xs uppercase tracking-widest mb-2 block" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Lesões ou restrições físicas
            </label>
            <textarea value={form.injuries} onChange={e => set('injuries', e.target.value)}
              placeholder="Ex: dor no joelho esquerdo, hérnia de disco L4-L5..."
              rows={2} className="w-full"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '10px 14px', color: '#e2e8f0', fontSize: 13, resize: 'none' }} />
          </div>

          <Slider label="Horas de sono por noite" value={form.sleep_hours} min={4} max={10} step={0.5}
            onChange={v => set('sleep_hours', v)} format={v => `${v}h`} />

          <div>
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Nível de estresse (1 = calmo, 5 = alto)
            </p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} onClick={() => set('stress_level', n)}
                  className="flex-1 py-2 rounded-lg font-bold text-sm transition-all"
                  style={{
                    background: form.stress_level === n ? 'rgba(236,72,153,0.2)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${form.stress_level === n ? 'rgba(236,72,153,0.4)' : 'rgba(255,255,255,0.07)'}`,
                    color: form.stress_level === n ? '#f472b6' : '#4b5563',
                    fontFamily: 'Orbitron, sans-serif',
                  }}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Tipo de trabalho
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { v: 'sedentary', l: 'Sedentário' },
                { v: 'light', l: 'Leve' },
                { v: 'moderate', l: 'Moderado' },
                { v: 'heavy', l: 'Pesado' },
              ].map(({ v, l }) => (
                <Pill key={v} active={form.work_type === v} onClick={() => set('work_type', v)}>{l}</Pill>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 1 — Treino */}
      {step === 1 && (
        <div className="flex flex-col gap-5">
          <StepHeader icon={Dumbbell} title="HISTÓRICO DE TREINO" subtitle="Experiência e disponibilidade" color="#a78bfa" />

          <div>
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Nível de experiência
            </p>
            <div className="flex flex-col gap-2">
              {[
                { v: 'beginner', l: 'Iniciante', sub: '0-1 ano de treino consistente' },
                { v: 'intermediate', l: 'Intermediário', sub: '1-3 anos, bases sólidas' },
                { v: 'advanced', l: 'Avançado', sub: '3+ anos, progressão técnica' },
              ].map(({ v, l, sub }) => (
                <button key={v} onClick={() => set('experience_level', v)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left transition-all"
                  style={{
                    background: form.experience_level === v ? 'rgba(124,58,237,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${form.experience_level === v ? 'rgba(124,58,237,0.35)' : 'rgba(255,255,255,0.07)'}`,
                  }}>
                  <div className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ background: form.experience_level === v ? '#a78bfa' : 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: form.experience_level === v ? '#a78bfa' : '#e2e8f0' }}>
                      {l}
                    </p>
                    <p className="text-xs" style={{ color: '#6b7280' }}>{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest mb-1" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Máximo de dias disponíveis por semana
            </p>
            <p className="text-xs mb-2" style={{ color: '#4b5563' }}>
              Nossos analistas vão definir a frequência ideal para o seu perfil — não precisa ser o máximo.
            </p>
            <div className="flex gap-2">
              {[3, 4, 5, 6].map(n => (
                <button key={n} onClick={() => set('days_available', n)}
                  className="flex-1 py-2.5 rounded-xl font-bold transition-all"
                  style={{
                    background: form.days_available === n ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${form.days_available === n ? 'rgba(124,58,237,0.4)' : 'rgba(255,255,255,0.07)'}`,
                    color: form.days_available === n ? '#a78bfa' : '#4b5563',
                    fontFamily: 'Orbitron, sans-serif',
                    fontSize: 14,
                  }}>
                  {n}×
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Equipamento disponível
            </p>
            <div className="flex flex-col gap-2">
              {[
                { v: 'full_gym', l: 'Academia completa', sub: 'Barras, halteres, máquinas, cabos' },
                { v: 'basic_gym', l: 'Academia básica', sub: 'Barras e halteres, sem máquinas' },
                { v: 'home', l: 'Em casa', sub: 'Halteres ajustáveis, barra fixa' },
                { v: 'minimal', l: 'Peso corporal', sub: 'Sem equipamento específico' },
              ].map(({ v, l, sub }) => (
                <button key={v} onClick={() => set('equipment', v)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left transition-all"
                  style={{
                    background: form.equipment === v ? 'rgba(59,130,246,0.08)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${form.equipment === v ? 'rgba(59,130,246,0.3)' : 'rgba(255,255,255,0.07)'}`,
                  }}>
                  <div className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ background: form.equipment === v ? '#60a5fa' : 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: form.equipment === v ? '#60a5fa' : '#e2e8f0' }}>{l}</p>
                    <p className="text-xs" style={{ color: '#6b7280' }}>{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 2 — Objetivo */}
      {step === 2 && (
        <div className="flex flex-col gap-5">
          <StepHeader icon={Target} title="OBJETIVOS" subtitle="Defina sua missão" color="#34d399" />

          <div>
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Objetivo principal
            </p>
            <div className="flex flex-col gap-2">
              {[
                { v: 'hypertrophy', l: 'Hipertrofia', sub: 'Ganho de massa muscular com volume e carga', color: '#a78bfa' },
                { v: 'strength', l: 'Força', sub: 'Maximizar cargas nos compostos (estilo powerlifting)', color: '#f59e0b' },
                { v: 'fat_loss', l: 'Perda de gordura', sub: 'Recomposição corporal com déficit calórico', color: '#f472b6' },
                { v: 'conditioning', l: 'Condicionamento', sub: 'Saúde geral, resistência e funcionalidade', color: '#34d399' },
              ].map(({ v, l, sub, color }) => (
                <button key={v} onClick={() => set('primary_goal', v)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left transition-all"
                  style={{
                    background: form.primary_goal === v ? `${color}12` : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${form.primary_goal === v ? `${color}40` : 'rgba(255,255,255,0.07)'}`,
                  }}>
                  <div className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ background: form.primary_goal === v ? color : 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: form.primary_goal === v ? color : '#e2e8f0' }}>{l}</p>
                    <p className="text-xs" style={{ color: '#6b7280' }}>{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Campo principal — descrição livre do corpo desejado */}
          <div>
            <label className="text-xs uppercase tracking-widest mb-1 block" style={{ color: '#34d399', fontFamily: 'Rajdhani, sans-serif' }}>
              Como você quer que seu corpo fique?
            </label>
            <p className="text-xs mb-2" style={{ color: '#4b5563' }}>
              Descreva com suas palavras — sem limitações.
            </p>
            <textarea value={form.goal_description} onChange={e => set('goal_description', e.target.value)}
              placeholder="Ex: quero ganhar peso mas ter abdômen definido. Não preciso ser enorme, só quero ser mais definido e perder a barriga. Quero me sentir bem de camiseta..."
              rows={4} className="w-full"
              style={{ background: 'rgba(52,211,153,0.04)', border: '1px solid rgba(52,211,153,0.2)', borderRadius: 12, padding: '12px 14px', color: '#e2e8f0', fontSize: 13, resize: 'none' }} />
          </div>

          <div>
            <label className="text-xs uppercase tracking-widest mb-2 block" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Peso alvo (kg) — opcional
            </label>
            <input type="number" step="0.5" placeholder={user?.weight_kg ? String(user.weight_kg) : '75'}
              value={form.target_weight_kg}
              onChange={e => set('target_weight_kg', e.target.value)}
              className="w-full text-center"
              style={{ fontFamily: 'Orbitron, sans-serif', fontSize: 22, padding: '12px', color: '#a78bfa' }} />
          </div>
        </div>
      )}

      {/* Step 3 — Alimentação */}
      {step === 3 && (
        <div className="flex flex-col gap-5">
          <StepHeader icon={UtensilsCrossed} title="ALIMENTAÇÃO" subtitle="Preferências e orçamento" color="#34d399" />

          <div>
            <p className="text-xs uppercase tracking-widest mb-1" style={{ color: '#a78bfa', fontFamily: 'Rajdhani, sans-serif' }}>
              Suplementos que você já usa
            </p>
            <p className="text-xs mb-2" style={{ color: '#4b5563' }}>Selecione todos que usa atualmente (nossos analistas vão recomendar o que falta).</p>
            <div className="flex flex-wrap gap-2">
              {[
                { v: 'creatina', l: '🔵 Creatina' },
                { v: 'whey', l: '🥛 Whey Protein' },
                { v: 'pre_treino', l: '⚡ Pré-treino' },
                { v: 'bcaa', l: '💊 BCAA' },
                { v: 'multivitaminico', l: '🌿 Multivitamínico' },
                { v: 'omega3', l: '🐟 Ômega 3' },
                { v: 'cafeina', l: '☕ Cafeína' },
                { v: 'glutamina', l: '🧪 Glutamina' },
                { v: 'nenhum', l: '❌ Nenhum' },
              ].map(({ v, l }) => {
                const active = form.supplements.includes(v)
                return (
                  <button key={v} onClick={() => {
                    if (v === 'nenhum') { set('supplements', active ? [] : ['nenhum']); return }
                    const current = form.supplements.filter(s => s !== 'nenhum')
                    set('supplements', active ? current.filter(s => s !== v) : [...current, v])
                  }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: active ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${active ? 'rgba(124,58,237,0.4)' : 'rgba(255,255,255,0.07)'}`,
                      color: active ? '#a78bfa' : '#6b7280',
                    }}>
                    {l}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="text-xs uppercase tracking-widest mb-1 block" style={{ color: '#ef4444', fontFamily: 'Rajdhani, sans-serif' }}>
              O que você normalmente não gosta de comer?
            </label>
            <p className="text-xs mb-2" style={{ color: '#4b5563' }}>Esses alimentos serão excluídos completamente do seu plano.</p>
            <textarea value={form.food_dislikes} onChange={e => set('food_dislikes', e.target.value)}
              placeholder="Ex: fígado, beterraba, peixe, frutos do mar, leite de vaca..."
              rows={3} className="w-full"
              style={{ background: 'rgba(239,68,68,0.04)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '12px 14px', color: '#e2e8f0', fontSize: 13, resize: 'none' }} />
          </div>

          <div>
            <label className="text-xs uppercase tracking-widest mb-2 block" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Orçamento mensal para alimentação (R$)
            </label>
            <input type="text" value={form.monthly_budget} onChange={e => set('monthly_budget', e.target.value)}
              placeholder="Ex: R$ 600, R$ 1.200..."
              className="w-full"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '10px 14px', color: '#e2e8f0', fontSize: 13 }} />
          </div>

          <div>
            <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Como é sua relação com a fome?
            </p>
            <div className="flex flex-col gap-2">
              {[
                { v: 'easy', l: 'Sinto fome facilmente', sub: 'Fico com fome pouco tempo após comer' },
                { v: 'moderate', l: 'Normal', sub: 'Tenho saciedade razoável entre refeições' },
                { v: 'hard', l: 'Dificilmente sinto fome', sub: 'Preciso lembrar de comer, saciedade alta' },
              ].map(({ v, l, sub }) => (
                <button key={v} onClick={() => set('hunger_difficulty', v)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left transition-all"
                  style={{
                    background: form.hunger_difficulty === v ? 'rgba(52,211,153,0.08)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${form.hunger_difficulty === v ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.07)'}`,
                  }}>
                  <div className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ background: form.hunger_difficulty === v ? '#34d399' : 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: form.hunger_difficulty === v ? '#34d399' : '#e2e8f0' }}>{l}</p>
                    <p className="text-xs" style={{ color: '#6b7280' }}>{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 4 — Relato Pessoal */}
      {step === 4 && (
        <div className="flex flex-col gap-5">
          <StepHeader icon={FileText} title="RELATO PESSOAL" subtitle="Suas palavras para nossa equipe" color="#f472b6" />

          <div>
            <label className="text-xs uppercase tracking-widest mb-2 block" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Como é seu estilo de vida no dia a dia?
            </label>
            <textarea value={form.lifestyle_description} onChange={e => set('lifestyle_description', e.target.value)}
              placeholder="Ex: trabalho 8h em escritório, ando pouco, como fora às vezes, durmo ~6h, tenho filho pequeno..."
              rows={3} className="w-full"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '10px 14px', color: '#e2e8f0', fontSize: 13, resize: 'none' }} />
          </div>

          <div>
            <label className="text-xs uppercase tracking-widest mb-2 block" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
              Em quanto tempo você espera ver resultado?
            </label>
            <input type="text" value={form.time_expectation} onChange={e => set('time_expectation', e.target.value)}
              placeholder="Ex: 3 meses, 6 meses, até dezembro..."
              className="w-full"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '10px 14px', color: '#e2e8f0', fontSize: 13 }} />
          </div>

          {/* Photo info notice */}
          <div className="flex items-start gap-3 p-3 rounded-xl"
            style={{ background: 'rgba(96,165,250,0.06)', border: '1px solid rgba(96,165,250,0.18)' }}>
            <ImageIcon size={15} style={{ color: '#60a5fa', flexShrink: 0, marginTop: 1 }} />
            <p className="text-xs leading-relaxed" style={{ color: '#6b7280' }}>
              Nossa equipe usará automaticamente suas fotos de <span style={{ color: '#60a5fa' }}>frente, lado e costas</span> para análise de composição corporal.
            </p>
          </div>

          {/* Botão Modo Hardcore */}
          <button
            onClick={() => setHardcoreMode(h => !h)}
            className="w-full py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all"
            style={{
              background: hardcoreMode
                ? 'linear-gradient(135deg, rgba(220,38,38,0.25), rgba(127,29,29,0.3))'
                : 'rgba(239,68,68,0.06)',
              border: `1px solid ${hardcoreMode ? 'rgba(220,38,38,0.6)' : 'rgba(239,68,68,0.2)'}`,
              color: hardcoreMode ? '#ef4444' : '#7f1d1d',
              fontFamily: 'Orbitron, sans-serif',
              letterSpacing: '0.12em',
              fontSize: 11,
              boxShadow: hardcoreMode ? '0 0 20px rgba(220,38,38,0.2)' : 'none',
            }}>
            {hardcoreMode ? '🔥' : '💀'} MODO HARDCORE {hardcoreMode ? '— ATIVO' : ''}
          </button>

          {/* HARDCORE commitment card — só aparece quando ativado */}
          {hardcoreMode && (
            <div className="rounded-2xl overflow-hidden fade-in-up"
              style={{ border: '1px solid rgba(239,68,68,0.4)', background: 'linear-gradient(135deg, rgba(30,0,0,0.8), rgba(15,0,0,0.95))' }}>
              {/* Header */}
              <div className="px-4 py-3 flex items-center gap-2"
                style={{ background: 'rgba(239,68,68,0.12)', borderBottom: '1px solid rgba(239,68,68,0.2)' }}>
                <span style={{ fontSize: 16 }}>⚠️</span>
                <p className="text-sm font-black uppercase tracking-widest" style={{ color: '#ef4444', fontFamily: 'Orbitron, sans-serif', fontSize: 11 }}>
                  LEIA COM ATENÇÃO
                </p>
              </div>
              {/* Body */}
              <div className="px-4 py-4 flex flex-col gap-3">
                <p className="text-sm font-bold leading-relaxed" style={{ color: '#fca5a5' }}>
                  Este serviço terá um custo. Se você chegou até aqui, é porque quer resultado de verdade — e resultado tem preço.
                </p>
                <p className="text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                  Nossa equipe vai monitorar sua evolução pelas fotos de progresso. Se percebermos que os números não estão andando como deveriam, <span style={{ color: '#fca5a5' }}>vamos entrar em contato</span> — porque na nossa experiência, quando a evolução trava, é porque o protocolo não está sendo seguido corretamente.
                </p>
                <div className="flex flex-col gap-1.5 pt-1">
                  {[
                    'Siga o protocolo exatamente como prescrito',
                    'Registre sua evolução regularmente com fotos',
                    'Sem resultado não é azar — é execução',
                  ].map((t, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-xs font-bold flex-shrink-0 mt-0.5" style={{ color: '#ef4444' }}>▸</span>
                      <p className="text-xs" style={{ color: '#6b7280' }}>{t}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs font-semibold" style={{ color: '#4b5563', borderTop: '1px solid rgba(239,68,68,0.1)', paddingTop: 10 }}>
                  Ao enviar sua avaliação você concorda com estes termos e está pronto para ser cobrado pelo resultado.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Aviso sobre fotos — removido (agora está no Step 4) */}

      {/* Navigation */}
      <div className="flex gap-2 mt-2">
        {step > 0 && (
          <button onClick={() => setStep(s => s - 1)}
            className="flex-1 py-3 rounded-xl text-sm font-semibold"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#6b7280' }}>
            Voltar
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button onClick={() => setStep(s => s + 1)}
            className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg,#7c3aed,#3b82f6)', color: '#fff', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.08em' }}>
            PRÓXIMO <ChevronRight size={16} />
          </button>
        ) : (
          <button onClick={generate} disabled={loading}
            className="flex-1 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg,#dc2626,#7c3aed)', color: '#fff', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.1em', boxShadow: '0 0 25px rgba(220,38,38,0.35)', opacity: loading ? 0.7 : 1 }}>
            <Zap size={16} /> {loading ? 'ENVIANDO...' : 'ESTOU PRONTO — ENVIAR AVALIAÇÃO'}
          </button>
        )}
      </div>
    </div>
  )}

    </div>
  )
}
