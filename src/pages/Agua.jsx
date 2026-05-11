import { useState, useEffect, useRef } from 'react'
import { Droplets, Plus, Minus, RotateCcw } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../hooks/useAuth'

const GLASS_ML = 250

function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) }
}

export default function Agua() {
  const { user } = useAuth()
  const todayStr = new Date().toISOString().slice(0, 10)

  const weight = user?.weight_kg || 60
  const goalLiters = weight / 20
  const goalGlasses = Math.ceil(goalLiters / (GLASS_ML / 1000))

  const [glasses, setGlassesState] = useState(0)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [saveStatus, setSaveStatus] = useState(null) // null | 'saving' | 'saved' | 'error'

  const debouncedSave = useRef(debounce(async (g, date) => {
    setSaveStatus('saving')
    try {
      await api.water.set(date, g)
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus(null), 1500)
    } catch (e) {
      console.error('[Água] Erro ao salvar:', e)
      setSaveStatus('error')
      setTimeout(() => setSaveStatus(null), 3000)
    }
  }, 800)).current

  useEffect(() => {
    setLoading(true)
    Promise.all([api.water.get(todayStr), api.water.history(7)]).then(([today, hist]) => {
      if (today) setGlassesState(today.glasses)
      if (hist) setHistory(hist)
    }).finally(() => setLoading(false))
  }, [])

  const setGlasses = (n) => {
    const val = Math.max(0, Math.min(n, goalGlasses + 4))
    setGlassesState(val)
    debouncedSave(val, todayStr)
  }

  const pct = Math.min((glasses / goalGlasses) * 100, 100)
  const ml = glasses * GLASS_ML

  const getStatusColor = () => {
    if (pct >= 100) return '#34d399'
    if (pct >= 60) return '#60a5fa'
    if (pct >= 30) return '#a78bfa'
    return '#4b5563'
  }

  const getStatusMsg = () => {
    if (pct >= 100) return '✅ Meta atingida! Excelente!'
    if (pct >= 75) return '💧 Quase lá, continue!'
    if (pct >= 50) return '🌊 No caminho certo'
    if (pct >= 25) return '💧 Continue bebendo água'
    return '⚠️ Beba mais água hoje'
  }

  const last7 = (() => {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const ds = d.toISOString().slice(0, 10)
      const isToday = ds === todayStr
      const h = isToday ? { glasses } : history.find(x => x.date === ds)
      const label = i === 0 ? 'Hoje' : i === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { weekday: 'short' })
      days.push({ date: ds, glasses: h?.glasses || 0, goal_glasses: h?.goal_glasses || goalGlasses, label, isToday })
    }
    return days
  })()

  return (
    <div className="flex flex-col gap-4 fade-in-up">
      <div>
        <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>HIDRATAÇÃO</p>
        <h2 className="text-xl font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#60a5fa', textShadow: '0 0 20px rgba(96,165,250,0.6)' }}>ÁGUA</h2>
        <p className="text-xs mt-0.5" style={{ color: '#4b5563' }}>Meta: {goalLiters.toFixed(1)}L ({goalGlasses} copos × {GLASS_ML}ml) · {weight}kg ÷ 20</p>
      </div>

      {/* Main card */}
      <div className="card-border-blue rounded-2xl p-5 flex flex-col items-center gap-4">
        {/* Círculo de progresso */}
        <div className="relative w-44 h-44">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(59,130,246,0.1)" strokeWidth="8" />
            <circle cx="50" cy="50" r="44" fill="none"
              stroke={getStatusColor()} strokeWidth="8" strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 44}`}
              strokeDashoffset={`${2 * Math.PI * 44 * (1 - pct / 100)}`}
              style={{ transition: 'all 0.5s ease', filter: `drop-shadow(0 0 6px ${getStatusColor()})` }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Droplets size={20} style={{ color: getStatusColor(), marginBottom: 4 }} />
            <p className="text-3xl font-black" style={{ fontFamily: 'Orbitron, sans-serif', color: getStatusColor() }}>{glasses}</p>
            <p className="text-xs" style={{ color: '#6b7280' }}>de {goalGlasses} copos</p>
            <p className="text-xs font-semibold mt-0.5" style={{ color: '#4b5563' }}>{ml}ml / {Math.round(goalLiters * 1000)}ml</p>
          </div>
        </div>

        <p className="text-sm text-center font-medium" style={{ color: getStatusColor() }}>{getStatusMsg()}</p>

        {saveStatus && (
          <p className="text-xs text-center" style={{
            color: saveStatus === 'saved' ? '#34d399' : saveStatus === 'error' ? '#ef4444' : '#6b7280'
          }}>
            {saveStatus === 'saving' && '💧 Salvando...'}
            {saveStatus === 'saved' && '✓ Salvo'}
            {saveStatus === 'error' && '⚠️ Erro ao salvar — verifique sua conexão'}
          </p>
        )}

        {/* Controles */}
        <div className="flex items-center gap-6">
          <button onClick={() => setGlasses(glasses - 1)}
            className="w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-90"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <Minus size={18} style={{ color: '#9ca3af' }} />
          </button>
          <button onClick={() => setGlasses(glasses + 1)}
            className="w-16 h-16 rounded-full flex items-center justify-center transition-all active:scale-90"
            style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.8), rgba(96,165,250,0.6))', boxShadow: '0 0 20px rgba(59,130,246,0.5)' }}>
            <Plus size={24} style={{ color: '#fff' }} />
          </button>
          <button onClick={() => setGlasses(0)}
            className="w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-90"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <RotateCcw size={16} style={{ color: '#9ca3af' }} />
          </button>
        </div>

        {/* Visual copos */}
        <div className="flex flex-wrap justify-center gap-1.5">
          {Array.from({ length: Math.min(goalGlasses, 12) }, (_, i) => (
            <button key={i} onClick={() => setGlasses(i < glasses ? i : i + 1)}
              className="w-8 h-10 rounded-b-lg rounded-t-sm transition-all"
              style={{
                border: `2px solid ${i < glasses ? 'rgba(59,130,246,0.6)' : 'rgba(255,255,255,0.08)'}`,
                background: i < glasses ? 'linear-gradient(to top, rgba(59,130,246,0.7), rgba(96,165,250,0.3))' : 'rgba(7,7,15,0.8)',
                boxShadow: i < glasses ? '0 0 8px rgba(59,130,246,0.4)' : 'none',
              }} />
          ))}
        </div>
      </div>

      {/* Histórico 7 dias */}
      <div className="card-border rounded-xl p-4">
        <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>ÚLTIMOS 7 DIAS</p>
        <div className="flex gap-1 items-end justify-between">
          {last7.map((day, i) => {
            const dayPct = Math.min((day.glasses / day.goal_glasses) * 100, 100)
            return (
              <div key={i} className="flex flex-col items-center gap-1 flex-1">
                <span className="text-xs" style={{ color: day.isToday ? '#60a5fa' : '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>{day.glasses}</span>
                <div className="w-full rounded-t-sm" style={{ height: 48, background: 'rgba(255,255,255,0.04)', position: 'relative', overflow: 'hidden' }}>
                  <div className="absolute bottom-0 left-0 right-0 rounded-t-sm transition-all duration-500"
                    style={{
                      height: `${dayPct}%`,
                      background: day.isToday ? 'linear-gradient(to top, #3b82f6, #60a5fa)' : dayPct >= 100 ? 'rgba(52,211,153,0.5)' : 'rgba(59,130,246,0.25)',
                      boxShadow: day.isToday ? '0 0 8px rgba(59,130,246,0.5)' : 'none',
                    }} />
                </div>
                <span style={{ color: day.isToday ? '#60a5fa' : '#4b5563', fontSize: 9, fontFamily: 'Rajdhani, sans-serif' }}>{day.label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="rounded-xl p-3" style={{ background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.1)' }}>
        <p className="text-xs font-semibold mb-1" style={{ color: '#60a5fa', fontFamily: 'Rajdhani, sans-serif' }}>💡 META PERSONALIZADA</p>
        <p className="text-xs" style={{ color: '#6b7280' }}>
          Baseada no seu peso de {weight}kg: {goalLiters.toFixed(1)} litros/dia = {goalGlasses} copos de {GLASS_ML}ml.
          Atualize seu peso no perfil para ajustar automaticamente.
        </p>
      </div>
    </div>
  )
}
