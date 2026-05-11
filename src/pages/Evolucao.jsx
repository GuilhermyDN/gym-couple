import { useState, useEffect } from 'react'
import { TrendingUp, TrendingDown, Plus, Scale, Target, Calendar, Camera } from 'lucide-react'
import { api } from '../api/client'
import { toast } from '../components/Toast'

function MiniChart({ data, color }) {
  if (data.length < 2) return null
  const values = data.map(d => d.weight_kg).filter(Boolean)
  if (values.length < 2) return null
  const min = Math.min(...values), max = Math.max(...values), range = max - min || 1
  const W = 200, H = 50
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - ((v - min) / range) * (H - 8) - 4}`).join(' ')
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 50 }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
      {values.map((v, i) => {
        const x = (i / (values.length - 1)) * W
        const y = H - ((v - min) / range) * (H - 8) - 4
        return <circle key={i} cx={x} cy={y} r={3} fill={color} />
      })}
    </svg>
  )
}

export default function Evolucao() {
  const [entries, setEntries] = useState([])
  const [adding, setAdding] = useState(false)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ weight_kg: '', body_fat_pct: '', chest_cm: '', waist_cm: '', hip_cm: '', arm_cm: '', notes: '' })
  const [photoFile, setPhotoFile] = useState(null)

  useEffect(() => { load() }, [])

  const load = async () => {
    setLoading(true)
    try {
      const data = await api.progress.list()
      setEntries(data || [])
    } catch (err) {
      toast(err.message || 'Erro ao carregar dados', 'error')
    }
    setLoading(false)
  }

  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!form.weight_kg) { toast('Peso é obrigatório', 'error'); return }
    setSaving(true)
    try {
      const entry = await api.progress.create({
        date: new Date().toISOString().slice(0, 10),
        weight_kg: parseFloat(form.weight_kg) || null,
        body_fat_pct: parseFloat(form.body_fat_pct) || null,
        chest_cm: parseFloat(form.chest_cm) || null,
        waist_cm: parseFloat(form.waist_cm) || null,
        hip_cm: parseFloat(form.hip_cm) || null,
        arm_cm: parseFloat(form.arm_cm) || null,
        notes: form.notes,
      })

      // Upload photo if selected
      if (photoFile && entry) {
        await api.photos.upload('progress', photoFile, `Progresso ${new Date().toLocaleDateString('pt-BR')}`)
      }

      setEntries(p => [entry, ...p])
      setForm({ weight_kg: '', body_fat_pct: '', chest_cm: '', waist_cm: '', hip_cm: '', arm_cm: '', notes: '' })
      setPhotoFile(null)
      setAdding(false)
    } catch (err) {
      toast(err.message || 'Erro ao salvar registro', 'error')
    }
    setSaving(false)
  }

  const del = async (id) => {
    if (!window.confirm('Tem certeza?')) return
    try {
      await api.progress.delete(id)
      setEntries(p => p.filter(e => e.id !== id))
    } catch (err) {
      toast(err.message || 'Erro ao excluir registro', 'error')
    }
  }

  const last = entries[0]
  const prev2 = entries[1]
  const weightDiff = last?.weight_kg && prev2?.weight_kg ? (last.weight_kg - prev2.weight_kg).toFixed(1) : null

  return (
    <div className="flex flex-col gap-4 fade-in-up">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>ACOMPANHAMENTO</p>
          <h2 className="text-xl font-bold glow-text-purple" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>EVOLUÇÃO</h2>
        </div>
        <button onClick={() => setAdding(!adding)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', boxShadow: '0 0 15px rgba(124,58,237,0.3)' }}>
          <Plus size={14} />
          Registrar
        </button>
      </div>

      {last && (
        <div className="grid grid-cols-2 gap-3">
          <div className="card-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-1">
              <Scale size={12} style={{ color: '#a78bfa' }} />
              <span className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Peso</span>
            </div>
            <p className="text-2xl font-black" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
              {last.weight_kg}<span className="text-sm font-normal" style={{ color: '#6b7280' }}>kg</span>
            </p>
            {weightDiff && (
              <div className="flex items-center gap-1 mt-1">
                {parseFloat(weightDiff) < 0
                  ? <TrendingDown size={12} style={{ color: '#34d399' }} />
                  : <TrendingUp size={12} style={{ color: '#f87171' }} />}
                <span className="text-xs" style={{ color: parseFloat(weightDiff) < 0 ? '#34d399' : '#f87171' }}>
                  {parseFloat(weightDiff) > 0 ? '+' : ''}{weightDiff}kg
                </span>
              </div>
            )}
          </div>
          {last.body_fat_pct && (
            <div className="card-border-blue rounded-xl p-4">
              <div className="flex items-center gap-1.5 mb-1">
                <Target size={12} style={{ color: '#60a5fa' }} />
                <span className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>Gordura</span>
              </div>
              <p className="text-2xl font-black" style={{ fontFamily: 'Orbitron, sans-serif', color: '#60a5fa' }}>
                {last.body_fat_pct}<span className="text-sm font-normal" style={{ color: '#6b7280' }}>%</span>
              </p>
            </div>
          )}
        </div>
      )}

      {entries.length >= 2 && (
        <div className="card-border rounded-xl p-4">
          <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>EVOLUÇÃO DO PESO</p>
          <MiniChart data={[...entries].reverse()} color="#a78bfa" />
        </div>
      )}

      {adding && (
        <div className="card-border rounded-2xl p-4 flex flex-col gap-3 fade-in-up">
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>NOVO REGISTRO</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Peso (kg) *</label>
              <input type="number" step="0.1" placeholder="75.5" value={form.weight_kg} onChange={e => setForm(p => ({ ...p, weight_kg: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>% Gordura</label>
              <input type="number" step="0.1" placeholder="15.0" value={form.body_fat_pct} onChange={e => setForm(p => ({ ...p, body_fat_pct: e.target.value }))} />
            </div>
          </div>
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>MEDIDAS (CM)</p>
          <div className="grid grid-cols-2 gap-2">
            {[['chest_cm', 'Peitoral'], ['waist_cm', 'Cintura'], ['hip_cm', 'Quadril'], ['arm_cm', 'Bíceps']].map(([k, label]) => (
              <div key={k}>
                <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>{label}</label>
                <input type="number" step="0.5" placeholder="—" value={form[k]} onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))} />
              </div>
            ))}
          </div>
          <div>
            <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>Observações</label>
            <textarea rows={2} placeholder="Como você está se sentindo?" value={form.notes}
              onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} style={{ resize: 'none' }} />
          </div>
          {/* Foto de progresso */}
          <label className="flex items-center gap-2 p-3 rounded-xl cursor-pointer"
            style={{ background: photoFile ? 'rgba(52,211,153,0.05)' : 'rgba(255,255,255,0.02)', border: `1px dashed ${photoFile ? 'rgba(52,211,153,0.3)' : 'rgba(124,58,237,0.2)'}` }}>
            <Camera size={16} style={{ color: photoFile ? '#34d399' : '#6b7280' }} />
            <span className="text-sm" style={{ color: photoFile ? '#34d399' : '#6b7280' }}>
              {photoFile ? photoFile.name : 'Adicionar foto de progresso (opcional)'}
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && setPhotoFile(e.target.files[0])} />
          </label>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className="flex-1 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', opacity: saving ? 0.6 : 1 }}>{saving ? 'Salvando...' : 'Salvar'}</button>
            <button onClick={() => setAdding(false)} className="flex-1 py-2.5 rounded-xl text-sm"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#9ca3af' }}>Cancelar</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-8"><div className="w-6 h-6 rounded-full border-2 animate-spin" style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} /></div>
      ) : entries.length === 0 && !adding ? (
        <div className="text-center py-12" style={{ color: '#4b5563' }}>
          <TrendingUp size={40} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhum registro ainda</p>
        </div>
      ) : (
        <div>
          <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>HISTÓRICO</p>
          <div className="flex flex-col gap-2">
            {entries.map(e => (
              <div key={e.id} className="rounded-xl p-3"
                style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Calendar size={11} style={{ color: '#6b7280' }} />
                      <span className="text-xs" style={{ color: '#6b7280' }}>
                        {new Date(e.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {e.weight_kg && <Stat label="Peso" val={`${e.weight_kg}kg`} color="#a78bfa" />}
                      {e.body_fat_pct && <Stat label="BF" val={`${e.body_fat_pct}%`} color="#60a5fa" />}
                      {e.chest_cm && <Stat label="Peit" val={`${e.chest_cm}cm`} color="#34d399" />}
                      {e.waist_cm && <Stat label="Cin" val={`${e.waist_cm}cm`} color="#f87171" />}
                      {e.arm_cm && <Stat label="Bíc" val={`${e.arm_cm}cm`} color="#fb923c" />}
                    </div>
                    {e.notes && <p className="text-xs mt-1 italic" style={{ color: '#4b5563' }}>"{e.notes}"</p>}
                  </div>
                  <button onClick={() => del(e.id)} className="text-xs p-1" style={{ color: '#4b5563' }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, val, color }) {
  return (
    <div>
      <p className="text-xs" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>{label}</p>
      <p className="text-sm font-bold" style={{ color, fontFamily: 'Orbitron, sans-serif' }}>{val}</p>
    </div>
  )
}
