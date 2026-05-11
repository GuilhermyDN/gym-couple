import { useState, useEffect } from 'react'
import { Dumbbell, Plus, Trash2, ChevronDown, ChevronUp, Save, TrendingUp, CheckCircle2, Circle, Settings, Play, X, ExternalLink } from 'lucide-react'
import { api, API_ORIGIN, getCachedExerciseImage, setCachedExerciseImage } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { toast } from '../components/Toast'

function ExerciseModal({ name, notes, onClose }) {
  const cached = getCachedExerciseImage(name)
  const [imgUrls, setImgUrls] = useState(cached || null)
  const [frameIdx, setFrameIdx] = useState(0)
  const [imgLoading, setImgLoading] = useState(!cached)
  const ytQuery = encodeURIComponent(`como fazer ${name} academia correto`)
  const ytUrl = `https://www.youtube.com/results?search_query=${ytQuery}`

  useEffect(() => {
    if (getCachedExerciseImage(name)) return // já tem cache
    fetch(`${API_ORIGIN}/api/anamnese/exercise-image?name=${encodeURIComponent(name)}`)
      .then(r => r.json())
      .then(d => {
        const urls = d?.urls?.length ? d.urls : (d?.url ? [d.url] : null)
        setCachedExerciseImage(name, urls)
        setImgUrls(urls)
        setImgLoading(false)
      })
      .catch(() => { setImgUrls(null); setImgLoading(false) })
  }, [name])

  // Cycle frames to simulate GIF — limpa ao desmontar
  useEffect(() => {
    if (!imgUrls || imgUrls.length < 2) return
    const interval = setInterval(() => setFrameIdx(i => (i + 1) % imgUrls.length), 800)
    return () => clearInterval(interval)
  }, [imgUrls])

  // Parse notes: "4×4-6 reps | RPE 8 | Adicione... | Técnica..."
  const noteParts = notes ? notes.split(' | ').filter(Boolean) : []

  return (
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,0.88)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', padding: '0' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 480, background: '#0d0d1f', borderRadius: '20px 20px 0 0', border: '1px solid rgba(124,58,237,0.2)', padding: '20px 20px 32px', maxHeight: '80vh', overflowY: 'auto' }}>

        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <p className="text-base font-bold" style={{ color: '#e2e8f0', fontFamily: 'Rajdhani, sans-serif', flex: 1, marginRight: 8 }}>{name}</p>
          <button onClick={onClose} className="p-1"><X size={18} style={{ color: '#6b7280' }} /></button>
        </div>

        {/* Image / animated frames */}
        {imgLoading ? (
          <div className="flex justify-center items-center rounded-xl mb-4" style={{ height: 180, background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.12)' }}>
            <div className="w-6 h-6 rounded-full border-2 animate-spin" style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
          </div>
        ) : imgUrls?.length ? (
          <div className="relative rounded-xl mb-4 overflow-hidden" style={{ border: '1px solid rgba(124,58,237,0.2)' }}>
            <img src={imgUrls[frameIdx]} alt={name} className="w-full"
              style={{ objectFit: 'cover', maxHeight: 220, display: 'block' }} />
            {imgUrls.length > 1 && (
              <div className="absolute bottom-2 right-2 flex gap-1">
                {imgUrls.map((_, i) => (
                  <div key={i} className="w-1.5 h-1.5 rounded-full"
                    style={{ background: i === frameIdx ? '#a78bfa' : 'rgba(255,255,255,0.3)' }} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl mb-4 gap-2"
            style={{ height: 140, background: 'rgba(124,58,237,0.04)', border: '1px dashed rgba(124,58,237,0.2)' }}>
            <Play size={28} style={{ color: '#4b5563' }} />
            <p className="text-xs" style={{ color: '#4b5563' }}>Sem imagem disponível</p>
          </div>
        )}

        {/* Instructions from AI notes */}
        {noteParts.length > 0 && (
          <div className="flex flex-col gap-2 mb-4">
            {noteParts.map((part, i) => (
              <div key={i} className="px-3 py-2 rounded-lg" style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.1)' }}>
                <p className="text-xs" style={{ color: '#c4b5fd' }}>{part}</p>
              </div>
            ))}
          </div>
        )}

        {/* YouTube link */}
        <a href={ytUrl} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold text-sm"
          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#ef4444', fontFamily: 'Rajdhani, sans-serif' }}>
          <Play size={15} fill="#ef4444" style={{ marginLeft: 2 }} />
          Ver tutorial no YouTube
          <ExternalLink size={13} />
        </a>
      </div>
    </div>
  )
}

function ExerciseVideoBtn({ name, notes }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="flex-shrink-0 flex items-center justify-center"
        style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
        <Play size={15} fill="#ef4444" style={{ color: '#ef4444', marginLeft: 2 }} />
      </button>
      {open && <ExerciseModal name={name} notes={notes} onClose={() => setOpen(false)} />}
    </>
  )
}

const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']

function WeightInput({ value, onChange, placeholder = '0kg' }) {
  return (
    <input type="number" step="0.5" placeholder={placeholder} value={value || ''}
      onChange={e => onChange(parseFloat(e.target.value) || null)}
      className="text-center w-full"
      style={{ fontSize: 13, padding: '6px 8px' }} />
  )
}

export default function MeuTreino() {
  const { user } = useAuth()
  const todayWeekday = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1
  const todayStr = new Date().toISOString().slice(0, 10)

  const [programs, setPrograms] = useState([])
  const [activeProgram, setActiveProgram] = useState(null)
  const [selectedDay, setSelectedDay] = useState(null)
  const [weekNumber, setWeekNumber] = useState(1)
  const [sessionSets, setSessionSets] = useState({}) // exerciseId -> [{set, weight, reps, done}]
  const [currentSession, setCurrentSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [anamneseStatus, setAnamneseStatus] = useState(null)

  // Program creation
  const [creatingProgram, setCreatingProgram] = useState(false)
  const [progForm, setProgForm] = useState({ name: '', duration_weeks: 8 })

  // Add exercise
  const [addingExercise, setAddingExercise] = useState(false)
  const [exForm, setExForm] = useState({ name: '', target_sets: 4, target_reps: 10 })

  const [savingSession, setSavingSession] = useState(false)

  // View mode: 'session' | 'progression' | 'settings'
  const [viewMode, setViewMode] = useState('session')
  const [progressionExercise, setProgressionExercise] = useState(null)
  const [progressionData, setProgressionData] = useState([])

  useEffect(() => {
    loadPrograms()
  }, [])

  const loadPrograms = async () => {
    setLoading(true)
    try {
      const [progs, anamneseData] = await Promise.all([
        api.programs.list(),
        api.anamnese.latest().catch(err => { toast(err.message || 'Erro ao carregar dados', 'error'); return null }),
      ])
      setPrograms(progs || [])
      if (anamneseData?.status) setAnamneseStatus(anamneseData.status)
      const active = (progs || []).find(p => p.active)
      if (active) {
        const full = await api.programs.get(active.id)
        setActiveProgram(full)
        // Select today's day
        const todayDay = full.days?.find(d => d.weekday === todayWeekday)
        setSelectedDay(todayDay || full.days?.[0] || null)
      }
    } catch (err) {
      toast(err.message || 'Erro ao carregar programas', 'error')
    }
    setLoading(false)
  }

  const createProgram = async () => {
    if (!progForm.name) return
    try {
      const prog = await api.programs.create(progForm)
      setPrograms(p => [...p, prog])
      setActiveProgram(prog)
      setSelectedDay(null)
      setCreatingProgram(false)
      setProgForm({ name: '', duration_weeks: 8 })
    } catch (err) {
      toast(err.message || 'Erro ao criar programa', 'error')
    }
  }

  const addDay = async () => {
    if (!activeProgram) return
    try {
      const weekday = selectedDay ? (selectedDay.weekday + 1) % 7 : 0
      const label = WEEKDAYS[weekday]
      const day = await api.programs.addDay(activeProgram.id, { weekday, label })
      const updated = { ...activeProgram, days: [...(activeProgram.days || []), { ...day, exercises: [] }] }
      setActiveProgram(updated)
      setSelectedDay({ ...day, exercises: [] })
    } catch (err) {
      toast(err.message || 'Erro ao adicionar dia', 'error')
    }
  }

  const addExercise = async () => {
    if (!activeProgram || !selectedDay || !exForm.name) return
    try {
      const ex = await api.programs.addExercise(activeProgram.id, selectedDay.id, exForm)
      const updatedDay = { ...selectedDay, exercises: [...(selectedDay.exercises || []), ex] }
      setSelectedDay(updatedDay)
      setActiveProgram(prev => ({
        ...prev,
        days: prev.days.map(d => d.id === selectedDay.id ? updatedDay : d)
      }))
      setExForm({ name: '', target_sets: 4, target_reps: 10 })
      setAddingExercise(false)
      // Init sets for this exercise
      setSessionSets(prev => ({
        ...prev,
        [ex.id]: Array.from({ length: ex.target_sets }, (_, i) => ({ set: i + 1, weight: null, reps: ex.target_reps, done: false }))
      }))
    } catch (err) {
      toast(err.message || 'Erro ao adicionar exercício', 'error')
    }
  }

  const deleteExercise = async (ex) => {
    if (!window.confirm('Tem certeza?')) return
    try {
      await api.programs.deleteExercise(activeProgram.id, selectedDay.id, ex.id)
      const updatedDay = { ...selectedDay, exercises: selectedDay.exercises.filter(e => e.id !== ex.id) }
      setSelectedDay(updatedDay)
      setActiveProgram(prev => ({ ...prev, days: prev.days.map(d => d.id === selectedDay.id ? updatedDay : d) }))
    } catch (err) {
      toast(err.message || 'Erro ao excluir exercício', 'error')
    }
  }

  const startSession = async () => {
    if (!activeProgram || !selectedDay) return
    // Initialize sets from program exercises
    const initSets = {}
    for (const ex of (selectedDay.exercises || [])) {
      initSets[ex.id] = Array.from({ length: ex.target_sets }, (_, i) => ({
        set: i + 1, weight: null, reps: ex.target_reps, done: false
      }))
    }
    setSessionSets(initSets)

    const session = await api.sessions.create({
      program_id: activeProgram.id,
      program_day_id: selectedDay.id,
      week_number: weekNumber,
      date: todayStr,
    })
    setCurrentSession(session)
  }

  const updateSet = (exId, setIdx, field, value) => {
    setSessionSets(prev => ({
      ...prev,
      [exId]: prev[exId].map((s, i) => i === setIdx ? { ...s, [field]: value } : s)
    }))
  }

  const saveSession = async () => {
    if (!currentSession || savingSession) return
    setSavingSession(true)
    const allSets = []
    for (const [exId, sets] of Object.entries(sessionSets)) {
      const ex = selectedDay.exercises.find(e => e.id === parseInt(exId))
      if (!ex) continue
      for (const s of sets) {
        allSets.push({
          program_exercise_id: parseInt(exId),
          exercise_name: ex.name,
          set_number: s.set,
          weight_kg: s.weight,
          reps: s.reps,
          completed: s.done ? 1 : 0,
        })
      }
    }
    try {
      await api.sessions.addSets(currentSession.id, allSets)
      toast('Treino salvo! 💪', 'success')
      setCurrentSession(null)
      setSessionSets({})
    } catch (err) {
      toast(err.message || 'Erro ao salvar treino', 'error')
    }
    setSavingSession(false)
  }

  const viewProgression = async (ex) => {
    setProgressionExercise(ex)
    setViewMode('progression')
    try {
      const data = await api.sessions.progression(ex.name)
      setProgressionData(data || [])
    } catch (err) {
      toast(err.message || 'Erro ao carregar progressão', 'error')
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
    </div>
  )

  // Awaiting team — anamnese pending
  if (!activeProgram && anamneseStatus === 'pending') return (
    <div className="flex flex-col gap-4 fade-in-up">
      <div>
        <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>MEU TREINO</p>
        <h2 className="text-xl font-bold glow-text-purple" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>PROGRAMA</h2>
      </div>
      <div className="flex flex-col items-center text-center py-10 gap-5">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)' }}>
          <div className="w-7 h-7 rounded-full border-2 animate-spin"
            style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
        </div>
        <div>
          <p className="text-base font-bold mb-2" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
            AGUARDANDO EQUIPE
          </p>
          <p className="text-sm leading-relaxed" style={{ color: '#94a3b8', maxWidth: 280 }}>
            Sua avaliação está sendo analisada pelos profissionais. Assim que concluírem, basta{' '}
            <span style={{ color: '#a78bfa', fontWeight: 600 }}>voltar e entrar novamente</span>{' '}
            — seu protocolo estará pronto.
          </p>
        </div>
        <p className="text-xs" style={{ color: '#6b7280' }}>
          🕐 Atendimento: <span style={{ color: '#34d399' }}>9h às 2h</span>
        </p>
      </div>
    </div>
  )

  // No program
  if (!activeProgram) return (
    <div className="flex flex-col gap-4 fade-in-up">
      <div>
        <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>MEU TREINO</p>
        <h2 className="text-xl font-bold glow-text-purple" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>PROGRAMA</h2>
      </div>

      <div className="text-center py-10" style={{ color: '#4b5563' }}>
        <Dumbbell size={48} className="mx-auto mb-3 opacity-20" />
        <p className="text-sm mb-1">Nenhum programa ativo</p>
        <p className="text-xs">Crie seu primeiro programa de treino</p>
      </div>

      {!creatingProgram ? (
        <button onClick={() => setCreatingProgram(true)}
          className="flex items-center justify-center gap-2 p-4 rounded-xl font-bold"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', boxShadow: '0 0 20px rgba(124,58,237,0.3)' }}>
          <Plus size={18} />
          Criar Programa
        </button>
      ) : (
        <div className="card-border rounded-2xl p-4 flex flex-col gap-3">
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>NOVO PROGRAMA</p>
          <div>
            <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Nome do programa</label>
            <input type="text" placeholder="ex: PPL - Setembro" value={progForm.name} onChange={e => setProgForm(p => ({ ...p, name: e.target.value }))} />
          </div>
          <div>
            <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Duração (semanas)</label>
            <input type="number" min={1} max={52} value={progForm.duration_weeks} onChange={e => setProgForm(p => ({ ...p, duration_weeks: parseInt(e.target.value) }))} />
          </div>
          <div className="flex gap-2">
            <button onClick={createProgram} className="flex-1 py-2.5 rounded-xl font-bold text-sm"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff' }}>Criar</button>
            <button onClick={() => setCreatingProgram(false)} className="flex-1 py-2.5 rounded-xl text-sm"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#9ca3af' }}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )

  // Progression view
  if (viewMode === 'progression' && progressionExercise) return (
    <div className="flex flex-col gap-4 fade-in-up">
      <div className="flex items-center gap-3">
        <button onClick={() => setViewMode('session')} className="text-xs px-3 py-1.5 rounded-lg"
          style={{ background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', color: '#a78bfa' }}>← Voltar</button>
        <div>
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>PROGRESSÃO</p>
          <h2 className="text-base font-bold" style={{ color: '#a78bfa' }}>{progressionExercise.name}</h2>
        </div>
      </div>

      {progressionData.length === 0 ? (
        <div className="text-center py-10" style={{ color: '#4b5563' }}>
          <TrendingUp size={40} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm">Sem dados ainda</p>
          <p className="text-xs mt-1">Complete ao menos 1 sessão com esse exercício</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {progressionData.map((row, i) => (
            <div key={i} className="card-border rounded-xl p-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)' }}>
                <span className="text-xs font-bold" style={{ color: '#a78bfa', fontFamily: 'Orbitron, sans-serif' }}>{row.week_number || i + 1}</span>
              </div>
              <div className="flex-1">
                <p className="text-xs" style={{ color: '#6b7280' }}>{new Date(row.date).toLocaleDateString('pt-BR')}</p>
                <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>
                  {row.max_weight ? `${row.max_weight}kg` : '—'} × {row.max_reps || '—'} reps
                </p>
              </div>
              {i > 0 && progressionData[i - 1].max_weight && row.max_weight && (
                <span className="text-xs font-bold" style={{ color: row.max_weight >= progressionData[i - 1].max_weight ? '#34d399' : '#f87171' }}>
                  {row.max_weight >= progressionData[i - 1].max_weight ? '↑' : '↓'}
                  {Math.abs(row.max_weight - progressionData[i - 1].max_weight).toFixed(1)}kg
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )

  // Main session view
  const exercises = selectedDay?.exercises || []
  const allDone = currentSession && exercises.length > 0 && exercises.every(ex =>
    (sessionSets[ex.id] || []).some(s => s.done)
  )

  return (
    <div className="flex flex-col gap-4 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>MEU TREINO</p>
          <h2 className="text-xl font-bold glow-text-purple" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
            {activeProgram.name}
          </h2>
          <p className="text-xs" style={{ color: '#4b5563' }}>Semana {weekNumber}/{activeProgram.duration_weeks}</p>
        </div>
        <div className="flex gap-2 items-center">
          <input type="number" min={1} max={activeProgram.duration_weeks} value={weekNumber}
            onChange={e => setWeekNumber(parseInt(e.target.value) || 1)}
            style={{ width: 50, textAlign: 'center', padding: '6px 8px' }} />
          <button onClick={() => setCreatingProgram(true)}
            className="p-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <Settings size={16} style={{ color: '#6b7280' }} />
          </button>
        </div>
      </div>

      {/* Days selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {(activeProgram.days || []).map(day => (
          <button key={day.id}
            onClick={() => { setSelectedDay({ ...day, exercises: day.exercises || [] }); setCurrentSession(null); setSessionSets({}) }}
            className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
            style={{
              background: selectedDay?.id === day.id ? 'linear-gradient(135deg, rgba(124,58,237,0.4), rgba(59,130,246,0.4))' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${selectedDay?.id === day.id ? 'rgba(124,58,237,0.5)' : 'rgba(255,255,255,0.06)'}`,
              color: selectedDay?.id === day.id ? '#a78bfa' : '#6b7280',
              fontFamily: 'Rajdhani, sans-serif',
            }}>
            {WEEKDAYS[day.weekday]?.substring(0, 3).toUpperCase() || `D${day.weekday}`}
          </button>
        ))}
        <button onClick={addDay}
          className="flex-shrink-0 px-2 py-1.5 rounded-lg"
          style={{ border: '1px dashed rgba(124,58,237,0.3)', color: '#7c3aed' }}>
          <Plus size={14} />
        </button>
      </div>

      {/* Selected day */}
      {selectedDay && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{selectedDay.label}</p>
            {!currentSession ? (
              <button onClick={startSession}
                className="px-4 py-2 rounded-xl text-sm font-bold transition-all active:scale-95"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', boxShadow: '0 0 12px rgba(124,58,237,0.4)' }}>
                ▶ Iniciar
              </button>
            ) : (
              <button onClick={saveSession} disabled={savingSession}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold"
                style={{ background: 'linear-gradient(135deg, #059669, #10b981)', color: '#fff', opacity: savingSession ? 0.6 : 1 }}>
                <Save size={14} />
                {savingSession ? 'Salvando...' : 'Salvar'}
              </button>
            )}
          </div>

          {/* Exercises */}
          <div className="flex flex-col gap-3">
            {exercises.map(ex => {
              const sets = sessionSets[ex.id] || Array.from({ length: ex.target_sets }, (_, i) => ({ set: i + 1, weight: null, reps: ex.target_reps, done: false }))
              const doneSets = sets.filter(s => s.done).length

              return (
                <div key={ex.id} className="card-border rounded-xl overflow-hidden">
                  <div className="flex items-center gap-3 p-3 pb-2">
                    <ExerciseVideoBtn name={ex.name} notes={ex.notes} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{ex.name}</p>
                      <p className="text-xs" style={{ color: '#6b7280' }}>Meta: {ex.target_sets}×{ex.target_reps}</p>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button onClick={() => viewProgression(ex)} className="p-1.5 rounded-lg" style={{ background: 'rgba(124,58,237,0.1)' }}>
                        <TrendingUp size={13} style={{ color: '#a78bfa' }} />
                      </button>
                      {!currentSession && (
                        <button onClick={() => deleteExercise(ex)} className="p-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.05)' }}>
                          <Trash2 size={13} style={{ color: '#6b7280' }} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Sets table */}
                  {currentSession && (
                    <div className="px-3 pb-3">
                      <div className="grid grid-cols-4 gap-1 mb-1">
                        {['Série', 'Peso (kg)', 'Reps', '✓'].map(h => (
                          <p key={h} className="text-center text-xs" style={{ color: '#4b5563', fontFamily: 'Rajdhani, sans-serif' }}>{h}</p>
                        ))}
                      </div>
                      {sets.map((s, idx) => (
                        <div key={idx} className="grid grid-cols-4 gap-1 mb-1">
                          <div className="flex items-center justify-center">
                            <span className="text-xs font-bold" style={{ color: '#6b7280', fontFamily: 'Orbitron, sans-serif' }}>{s.set}</span>
                          </div>
                          <WeightInput value={s.weight} onChange={v => updateSet(ex.id, idx, 'weight', v)} />
                          <input type="number" min={1} value={s.reps || ''} onChange={e => updateSet(ex.id, idx, 'reps', parseInt(e.target.value))}
                            className="text-center" style={{ fontSize: 13, padding: '6px 8px' }} />
                          <button onClick={() => updateSet(ex.id, idx, 'done', !s.done)}
                            className="flex items-center justify-center">
                            {s.done
                              ? <CheckCircle2 size={20} style={{ color: '#a78bfa', filter: 'drop-shadow(0 0 4px rgba(167,139,250,0.5))' }} />
                              : <Circle size={20} style={{ color: '#374151' }} />}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}

            {!currentSession && !addingExercise && (
              <button onClick={() => setAddingExercise(true)}
                className="flex items-center justify-center gap-2 p-3 rounded-xl text-sm font-semibold"
                style={{ border: '1px dashed rgba(124,58,237,0.3)', color: '#7c3aed', background: 'rgba(124,58,237,0.04)' }}>
                <Plus size={16} />
                Adicionar Exercício
              </button>
            )}

            {addingExercise && (
              <div className="card-border rounded-xl p-4 flex flex-col gap-3">
                <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>NOVO EXERCÍCIO</p>
                <input type="text" placeholder="Nome do exercício" value={exForm.name} onChange={e => setExForm(p => ({ ...p, name: e.target.value }))} />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Séries</label>
                    <input type="number" min={1} value={exForm.target_sets} onChange={e => setExForm(p => ({ ...p, target_sets: parseInt(e.target.value) }))} />
                  </div>
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Reps alvo</label>
                    <input type="number" min={1} value={exForm.target_reps} onChange={e => setExForm(p => ({ ...p, target_reps: parseInt(e.target.value) }))} />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={addExercise} className="flex-1 py-2 rounded-xl text-sm font-bold"
                    style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff' }}>Adicionar</button>
                  <button onClick={() => setAddingExercise(false)} className="flex-1 py-2 rounded-xl text-sm"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#9ca3af' }}>Cancelar</button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {!selectedDay && activeProgram.days?.length === 0 && (
        <div className="text-center py-8" style={{ color: '#4b5563' }}>
          <p className="text-sm">Adicione dias de treino usando o botão "+" acima</p>
        </div>
      )}
    </div>
  )
}
