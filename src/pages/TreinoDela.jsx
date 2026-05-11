import { useState, useEffect } from 'react'
import { Heart, CheckCircle2, Circle, Sparkles, RefreshCw } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../hooks/useAuth'

const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']

export default function TreinoDela() {
  const { user, hasPartner, partner } = useAuth()
  const [program, setProgram] = useState(null)
  const [selectedDay, setSelectedDay] = useState(null)
  const [loading, setLoading] = useState(true)
  const todayWeekday = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1

  // Local check tracking (readonly view — doesn't save to API)
  const [checked, setChecked] = useState({})

  useEffect(() => {
    if (hasPartner) loadPartnerProgram()
    else setLoading(false)
  }, [hasPartner])

  const loadPartnerProgram = async () => {
    setLoading(true)
    try {
      const prog = await api.programs.partnerActive()
      setProgram(prog)
      if (prog?.days?.length) {
        const today = prog.days.find(d => d.weekday === todayWeekday)
        setSelectedDay(today || prog.days[0])
      }
    } catch { /* toast exibido pelo apiFetch */ }
    finally { setLoading(false) }
  }

  const toggle = (exId) => setChecked(p => ({ ...p, [exId]: !p[exId] }))

  if (!hasPartner) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4 fade-in-up">
      <Heart size={56} style={{ color: '#ec4899', opacity: 0.3 }} />
      <div className="text-center">
        <p className="text-sm font-semibold" style={{ color: '#f9a8d4' }}>Sem parceiro vinculado</p>
        <p className="text-xs mt-1" style={{ color: '#6b7280' }}>Vincule alguém para ver o treino aqui</p>
      </div>
    </div>
  )

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 rounded-full border-2 animate-spin" style={{ borderColor: '#ec4899', borderTopColor: 'transparent' }} />
    </div>
  )

  if (!program) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4 fade-in-up">
      <Heart size={56} style={{ color: '#ec4899', opacity: 0.3 }} />
      <div className="text-center">
        <p className="text-sm font-semibold" style={{ color: '#f9a8d4' }}>{partner?.name} não tem programa ativo</p>
        <p className="text-xs mt-1" style={{ color: '#6b7280' }}>Quando criar um programa, vai aparecer aqui</p>
      </div>
      <button onClick={loadPartnerProgram} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
        style={{ background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.2)', color: '#f472b6' }}>
        <RefreshCw size={14} />
        Atualizar
      </button>
    </div>
  )

  const exercises = selectedDay?.exercises || []
  const doneCount = exercises.filter(ex => checked[ex.id]).length

  return (
    <div className="flex flex-col gap-4 fade-in-up">
      {/* Header */}
      <div className="relative rounded-2xl overflow-hidden p-5"
        style={{ background: 'linear-gradient(135deg, #2d0a3a 0%, #0a0a1f 50%, #1a0a2d 100%)', border: '1px solid rgba(236,72,153,0.25)' }}>
        <div className="absolute top-0 right-0 w-28 h-28 rounded-full opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #ec4899, transparent)', transform: 'translate(30%, -30%)' }} />
        <div className="relative">
          <div className="flex items-center gap-2 mb-1">
            <Heart size={14} style={{ color: '#f472b6' }} />
            <p className="text-xs uppercase tracking-widest" style={{ color: '#9d4070', fontFamily: 'Rajdhani, sans-serif' }}>
              TREINO DE {partner?.name?.split(' ')[0]?.toUpperCase()}
            </p>
          </div>
          <h2 className="text-xl font-bold mb-1" style={{ fontFamily: 'Orbitron, sans-serif', color: '#f9a8d4', textShadow: '0 0 20px rgba(244,114,182,0.6)' }}>
            {program.name}
          </h2>
          {selectedDay && (
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg"
              style={{ background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.2)' }}>
              <Sparkles size={10} style={{ color: '#f472b6' }} />
              <span className="text-xs" style={{ color: '#f9a8d4', fontFamily: 'Rajdhani, sans-serif' }}>
                {WEEKDAYS[selectedDay.weekday]} · {selectedDay.label}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Day selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {(program.days || []).map(day => (
          <button key={day.id}
            onClick={() => { setSelectedDay(day); setChecked({}) }}
            className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{
              background: selectedDay?.id === day.id ? 'rgba(236,72,153,0.2)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${selectedDay?.id === day.id ? 'rgba(236,72,153,0.4)' : 'rgba(255,255,255,0.06)'}`,
              color: selectedDay?.id === day.id ? '#f9a8d4' : '#6b7280',
              fontFamily: 'Rajdhani, sans-serif',
            }}>
            {WEEKDAYS[day.weekday]?.substring(0, 3).toUpperCase() || `D${day.weekday}`}
          </button>
        ))}
      </div>

      {/* Progress */}
      {exercises.length > 0 && (
        <div className="rounded-xl p-3" style={{ background: 'rgba(236,72,153,0.04)', border: '1px solid rgba(236,72,153,0.15)' }}>
          <div className="flex justify-between text-xs mb-2" style={{ fontFamily: 'Rajdhani, sans-serif', color: '#6b7280' }}>
            <span>ACOMPANHAMENTO</span>
            <span style={{ color: '#f472b6' }}>{doneCount}/{exercises.length}</span>
          </div>
          <div className="h-1.5 rounded-full" style={{ background: 'rgba(236,72,153,0.1)' }}>
            <div className="h-full rounded-full transition-all duration-500"
              style={{ width: `${exercises.length > 0 ? (doneCount / exercises.length) * 100 : 0}%`, background: 'linear-gradient(90deg, #ec4899, #f472b6)', boxShadow: '0 0 8px rgba(236,72,153,0.4)' }} />
          </div>
        </div>
      )}

      {/* Exercises */}
      <div className="flex flex-col gap-2">
        {exercises.length === 0 ? (
          <div className="text-center py-8" style={{ color: '#4b5563' }}>
            <p className="text-sm">Nenhum exercício nesse dia</p>
          </div>
        ) : exercises.map(ex => {
          const done = checked[ex.id]
          return (
            <div key={ex.id} onClick={() => toggle(ex.id)}
              className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all"
              style={{
                background: done ? 'rgba(236,72,153,0.08)' : 'rgba(255,255,255,0.02)',
                border: `1px solid ${done ? 'rgba(236,72,153,0.25)' : 'rgba(255,255,255,0.05)'}`,
              }}>
              {done
                ? <CheckCircle2 size={22} style={{ color: '#f472b6', filter: 'drop-shadow(0 0 6px rgba(244,114,182,0.6))', flexShrink: 0 }} />
                : <Circle size={22} style={{ color: '#374151', flexShrink: 0 }} />}
              <div className="flex-1">
                <p className="text-sm font-medium" style={{ color: done ? '#f9a8d4' : '#e2e8f0', textDecoration: done ? 'line-through' : 'none' }}>
                  {ex.name}
                </p>
                <p className="text-xs" style={{ color: '#6b7280' }}>{ex.target_sets}×{ex.target_reps}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="rounded-xl p-3 text-xs" style={{ background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.1)', color: '#6b7280' }}>
        👁️ Modo visualização — você está vendo o programa de {partner?.name?.split(' ')[0]}. Os check-marks aqui são só para seu acompanhamento.
      </div>
    </div>
  )
}
