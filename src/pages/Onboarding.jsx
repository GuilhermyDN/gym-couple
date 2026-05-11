import { useState, useEffect, useRef } from 'react'
import {
  Zap, User, Target, Link2, Camera, CheckCircle,
  ChevronRight, Copy, Check, AlertCircle, X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { api } from '../api/client'

// ─── Fast inline typewriter ───────────────────────────────────────────────────
function Typewriter({ text, speed = 20, color = '#a78bfa', onDone }) {
  const [displayed, setDisplayed] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    setDisplayed('')
    let i = 0
    function tick() {
      if (i >= text.length) { onDone?.(); return }
      setDisplayed(text.slice(0, ++i))
      ref.current = setTimeout(tick, speed)
    }
    ref.current = setTimeout(tick, 120)
    return () => clearTimeout(ref.current)
  }, [text])

  return (
    <p className="text-xs leading-relaxed"
      style={{ fontFamily: 'monospace', color, minHeight: 36 }}>
      {displayed}
      {displayed.length < text.length && (
        <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle animate-pulse"
          style={{ background: color }} />
      )}
    </p>
  )
}

// ─── Step card wrapper ────────────────────────────────────────────────────────
function StepCard({ icon: Icon, badge, title, color, glow, children }) {
  return (
    <div className="rounded-2xl p-5"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${color}33`,
        boxShadow: `0 0 40px ${glow}12`,
      }}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${glow}20`, border: `1px solid ${color}40` }}>
          <Icon size={18} style={{ color }} />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest"
            style={{ color: `${color}99`, fontFamily: 'Rajdhani, sans-serif' }}>
            {badge}
          </p>
          <h2 className="text-base font-bold leading-tight"
            style={{ fontFamily: 'Orbitron, sans-serif', color }}>
            {title}
          </h2>
        </div>
      </div>
      {children}
    </div>
  )
}

// ─── Form field helpers ───────────────────────────────────────────────────────
function Label({ children }) {
  return (
    <p className="text-xs uppercase tracking-widest mb-2"
      style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>
      {children}
    </p>
  )
}

function SegmentedPicker({ options, value, onChange, color = '#a78bfa' }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {options.map(({ v, l }) => (
        <button key={v} onClick={() => onChange(v)}
          className="flex-1 py-2 rounded-xl text-sm font-semibold transition-all"
          style={{
            background: value === v ? `${color}20` : 'rgba(255,255,255,0.04)',
            border: `1px solid ${value === v ? color : 'rgba(255,255,255,0.08)'}`,
            color: value === v ? color : '#4b5563',
            minWidth: 60,
          }}>
          {l}
        </button>
      ))}
    </div>
  )
}

function NumInput({ label, value, onChange, unit, placeholder, min, max }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="relative">
        <input type="number" value={value} onChange={e => onChange(e.target.value)}
          placeholder={placeholder} min={min} max={max}
          className="w-full pr-10"
          style={{ fontFamily: 'Orbitron, sans-serif', fontSize: 18, padding: '10px 12px', color: '#a78bfa' }} />
        {unit && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs"
            style={{ color: '#4b5563' }}>{unit}</span>
        )}
      </div>
    </div>
  )
}

function SaveBtn({ label, loading, disabled, onClick, color = '#7c3aed' }) {
  return (
    <button onClick={onClick} disabled={loading || disabled}
      className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
      style={{
        background: loading || disabled
          ? 'rgba(255,255,255,0.05)'
          : `linear-gradient(135deg, ${color}, ${color}aa)`,
        color: loading || disabled ? '#374151' : '#fff',
        fontFamily: 'Rajdhani, sans-serif',
        letterSpacing: '0.1em',
        boxShadow: loading || disabled ? 'none' : `0 0 20px ${color}40`,
        cursor: loading || disabled ? 'not-allowed' : 'pointer',
      }}>
      {loading
        ? <><div className="w-4 h-4 rounded-full border-2 animate-spin"
            style={{ borderColor: '#374151', borderTopColor: '#6b7280' }} /> SALVANDO...</>
        : <>{label} <ChevronRight size={15} /></>}
    </button>
  )
}

// ─── Main Onboarding ──────────────────────────────────────────────────────────
export default function Onboarding({ onDone }) {
  const { user, refreshUser, linkPartner } = useAuth()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const fileRef = useRef(null)

  // Step 1 — physical profile
  const [weight, setWeight]   = useState(user?.weight_kg   || '')
  const [height, setHeight]   = useState(user?.height_cm   || '')
  const [birth, setBirth]     = useState(user?.birth_date   || '')
  const [sex, setSex]         = useState(user?.sex          || '')

  // Step 2 — goals
  const [goal, setGoal]         = useState(user?.goal     || 'ganho')
  const [activity, setActivity] = useState(user?.activity || 'moderado')

  // Step 3 — partner
  const [partnerCode, setPartnerCode] = useState('')
  const [codeCopied, setCodeCopied]   = useState(false)
  const [partnerLinked, setPartnerLinked] = useState(!!user?.partner_id)

  // Step 4 — selfie + fotos corporais opcionais
  const [selfieFile, setSelfieFile]       = useState(null)
  const [selfiePreview, setSelfiePreview] = useState(null)
  const [selfieUploaded, setSelfieUploaded] = useState(false)
  const selfieRef  = useRef(null)
  const selfieGalRef = useRef(null)

  const [photos, setPhotos] = useState({ front: null, side: null, back: null })
  const [previews, setPreviews] = useState({ front: null, side: null, back: null })
  const [uploaded, setUploaded] = useState({ front: false, side: false, back: false })
  const fileRefs   = { front: useRef(null), side: useRef(null), back: useRef(null) }
  const cameraRefs = { front: useRef(null), side: useRef(null), back: useRef(null) }

  const TOTAL = 5 // steps 0..4 + done = step 5

  function flash(fn) {
    setSaved(false)
    setSaving(true)
    setError('')
    fn()
      .then(() => { setSaved(true); setTimeout(() => advance(), 700) })
      .catch(err => setError(err?.message || 'Erro ao salvar'))
      .finally(() => setSaving(false))
  }

  function advance() { setStep(s => s + 1); setError(''); setSaved(false) }

  async function saveProfile() {
    const body = {}
    if (weight)  body.weight_kg  = parseFloat(weight)
    if (height)  body.height_cm  = parseFloat(height)
    if (birth)   body.birth_date = birth
    if (sex)     body.sex        = sex
    await api.auth.updateProfile(body)
    await refreshUser()
  }

  async function saveGoals() {
    await api.auth.updateProfile({ goal, activity })
    await refreshUser()
  }

  async function savePartner() {
    if (partnerCode.trim()) {
      const res = await api.auth.linkPartner(partnerCode.trim().toUpperCase())
      if (res?.error) throw new Error(res.error)
      await refreshUser()
      setPartnerLinked(true)
    }
  }

  function handleSelfieSelect(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setSelfieFile(file)
    setSelfiePreview(URL.createObjectURL(file))
    setSelfieUploaded(false)
  }

  async function saveStep4() {
    // Faz upload da selfie como avatar
    if (selfieFile && !selfieUploaded) {
      await api.auth.uploadAvatar(selfieFile)
      await refreshUser()
      setSelfieUploaded(true)
    }
    // Fotos corporais opcionais
    const types = ['front', 'side', 'back']
    for (const type of types) {
      if (photos[type] && !uploaded[type]) {
        await api.photos.upload(type, photos[type], 'Foto inicial')
        setUploaded(u => ({ ...u, [type]: true }))
      }
    }
  }

  function handlePhotoSelect(type, e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotos(p => ({ ...p, [type]: file }))
    setPreviews(p => ({ ...p, [type]: URL.createObjectURL(file) }))
    setUploaded(u => ({ ...u, [type]: false }))
  }

  function copyCode() {
    navigator.clipboard.writeText(user?.partner_code || '')
    setCodeCopied(true)
    setTimeout(() => setCodeCopied(false), 2000)
  }

  async function finish() {
    await api.auth.onboardingDone().catch(() => {})
    await refreshUser()
    onDone()
  }

  // ── Step 0: Welcome ─────────────────────────────────────────────────────────
  if (step === 0) return (
    <Screen glow="#7c3aed">
      <div className="flex flex-col items-center text-center gap-6">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#3b82f6)', boxShadow: '0 0 40px rgba(124,58,237,0.5)' }}>
          <Zap size={28} color="#fff" />
        </div>
        <div>
          <p className="text-xs mb-2 font-mono" style={{ color: '#4b5563' }}>[ SISTEMA v1.0 ]</p>
          <h1 className="text-xl font-bold mb-2" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
            NOVO CAÇADOR
          </h1>
          <h2 className="text-2xl font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#e2e8f0' }}>
            DETECTADO
          </h2>
        </div>

        <div className="w-full rounded-xl p-4"
          style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.2)' }}>
          <Typewriter
            text={`▸ Identidade verificada: ${user?.name?.toUpperCase() || 'CAÇADOR'}.\n▸ Status: Dados biométricos incompletos.\n▸ Para ativar o SISTEMA completo, preencha seu perfil agora.\n▸ Isso levará menos de 2 minutos.`}
            speed={18}
            color="#a78bfa"
          />
        </div>

        <button onClick={advance}
          className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#3b82f6)', color: '#fff', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.12em', boxShadow: '0 0 20px rgba(124,58,237,0.4)' }}>
          INICIAR CONFIGURAÇÃO <ChevronRight size={16} />
        </button>

        <p className="text-xs" style={{ color: '#374151' }}>
          As fotos são necessárias para liberar a avaliação completa
        </p>
      </div>
    </Screen>
  )

  // ── Step 1: Physical profile ─────────────────────────────────────────────────
  if (step === 1) return (
    <Screen glow="#60a5fa">
      <ProgressDots total={TOTAL} current={1} />
      <StepCard icon={User} badge="MISSÃO 01 / 04" title="PERFIL FÍSICO" color="#60a5fa" glow="#3b82f6">
        <Typewriter
          text="▸ Dados biométricos necessários. O SISTEMA usa essas informações para calcular sua meta de água, calorias e macros ideais."
          speed={16} color="#93c5fd"
        />

        <div className="flex flex-col gap-4 mt-5">
          <div className="grid grid-cols-2 gap-3">
            <NumInput label="Peso" value={weight} onChange={setWeight} unit="kg" placeholder="75" min={30} max={250} />
            <NumInput label="Altura" value={height} onChange={setHeight} unit="cm" placeholder="175" min={100} max={250} />
          </div>

          <div>
            <Label>Data de nascimento</Label>
            <input type="date" value={birth} onChange={e => setBirth(e.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className="w-full"
              style={{ color: birth ? '#a78bfa' : '#4b5563', fontFamily: 'Orbitron, sans-serif', fontSize: 14, padding: '10px 12px' }} />
          </div>

          <div>
            <Label>Sexo biológico</Label>
            <SegmentedPicker
              options={[{ v: 'M', l: 'Masculino' }, { v: 'F', l: 'Feminino' }]}
              value={sex} onChange={setSex} color="#60a5fa"
            />
          </div>

          {error && <ErrorMsg msg={error} />}
          {saved && <SavedMsg />}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <SaveBtn
            label="SALVAR E CONTINUAR"
            loading={saving}
            disabled={!weight || !height || !sex}
            onClick={() => flash(saveProfile)}
            color="#3b82f6"
          />
          <button onClick={advance} className="text-xs py-1.5" style={{ color: '#374151' }}>
            Pular esta etapa
          </button>
        </div>
      </StepCard>
    </Screen>
  )

  // ── Step 2: Goals ────────────────────────────────────────────────────────────
  if (step === 2) return (
    <Screen glow="#a78bfa">
      <ProgressDots total={TOTAL} current={2} />
      <StepCard icon={Target} badge="MISSÃO 02 / 04" title="OBJETIVO E ATIVIDADE" color="#a78bfa" glow="#7c3aed">
        <Typewriter
          text="▸ Defina seus parâmetros de missão. Objetivo e nível de atividade determinam seu TDEE e superávit ou déficit calórico."
          speed={16} color="#c4b5fd"
        />

        <div className="flex flex-col gap-5 mt-5">
          <div>
            <Label>Objetivo principal</Label>
            <div className="flex flex-col gap-2">
              {[
                { v: 'ganho', l: 'Ganho de Massa', sub: 'Superávit calórico, hipertrofia', color: '#a78bfa' },
                { v: 'perda', l: 'Perda de Gordura', sub: 'Déficit calórico, preservar músculo', color: '#f472b6' },
                { v: 'manutenção', l: 'Manutenção', sub: 'Manter composição atual, saúde', color: '#34d399' },
              ].map(({ v, l, sub, color }) => (
                <button key={v} onClick={() => setGoal(v)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left transition-all"
                  style={{
                    background: goal === v ? `${color}12` : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${goal === v ? `${color}45` : 'rgba(255,255,255,0.07)'}`,
                  }}>
                  <div className="w-3 h-3 rounded-full flex-shrink-0 mt-0.5"
                    style={{ background: goal === v ? color : 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p className="text-sm font-semibold" style={{ color: goal === v ? color : '#e2e8f0' }}>{l}</p>
                    <p className="text-xs" style={{ color: '#6b7280' }}>{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>Nível de atividade diária</Label>
            <div className="flex flex-col gap-1.5">
              {[
                { v: 'sedentário', l: 'Sedentário', sub: 'Trabalho de escritório, pouco movimento' },
                { v: 'leve', l: 'Leve', sub: 'Caminhadas, trabalho em pé' },
                { v: 'moderado', l: 'Moderado', sub: 'Exercícios 3-5×/semana' },
                { v: 'intenso', l: 'Intenso', sub: 'Exercícios diários ou trabalho físico' },
              ].map(({ v, l, sub }) => (
                <button key={v} onClick={() => setActivity(v)}
                  className="flex items-center gap-3 p-2.5 rounded-xl text-left transition-all"
                  style={{
                    background: activity === v ? 'rgba(124,58,237,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${activity === v ? 'rgba(124,58,237,0.35)' : 'rgba(255,255,255,0.06)'}`,
                  }}>
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ background: activity === v ? '#a78bfa' : 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p className="text-sm font-medium" style={{ color: activity === v ? '#a78bfa' : '#94a3b8' }}>{l}</p>
                    <p className="text-xs" style={{ color: '#4b5563' }}>{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {error && <ErrorMsg msg={error} />}
          {saved && <SavedMsg />}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <SaveBtn
            label="SALVAR E CONTINUAR"
            loading={saving}
            onClick={() => flash(saveGoals)}
            color="#7c3aed"
          />
          <button onClick={advance} className="text-xs py-1.5" style={{ color: '#374151' }}>
            Pular esta etapa
          </button>
        </div>
      </StepCard>
    </Screen>
  )

  // ── Step 3: Partner ──────────────────────────────────────────────────────────
  if (step === 3) return (
    <Screen glow="#ec4899">
      <ProgressDots total={TOTAL} current={3} />
      <StepCard icon={Link2} badge="MISSÃO 03 / 04" title="VINCULAR PARCEIRO" color="#f472b6" glow="#ec4899">
        <Typewriter
          text="▸ Compartilhe seu código com seu parceiro, ou insira o código dele. Vocês poderão ver treinos, macros e progresso um do outro."
          speed={16} color="#f9a8d4"
        />

        <div className="flex flex-col gap-4 mt-5">
          {/* User's own code */}
          <div>
            <Label>Seu código de Caçador</Label>
            <button onClick={copyCode}
              className="w-full flex items-center justify-between p-3 rounded-xl"
              style={{ background: 'rgba(236,72,153,0.08)', border: '1px solid rgba(236,72,153,0.25)' }}>
              <span style={{ fontFamily: 'Orbitron, sans-serif', fontSize: 22, color: '#f472b6', letterSpacing: '0.2em' }}>
                {user?.partner_code || '------'}
              </span>
              {codeCopied
                ? <Check size={18} style={{ color: '#34d399' }} />
                : <Copy size={16} style={{ color: '#f472b6' }} />}
            </button>
            <p className="text-xs mt-1.5" style={{ color: '#4b5563' }}>
              Toque para copiar · Envie para seu parceiro
            </p>
          </div>

          {/* Partner's code input */}
          {!partnerLinked ? (
            <div>
              <Label>Código do parceiro</Label>
              <input
                value={partnerCode}
                onChange={e => setPartnerCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="EX: AB12CD"
                maxLength={6}
                className="w-full text-center"
                style={{ fontFamily: 'Orbitron, sans-serif', fontSize: 22, padding: '12px', color: '#f472b6', letterSpacing: '0.2em' }}
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 p-3 rounded-xl"
              style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.2)' }}>
              <CheckCircle size={16} style={{ color: '#34d399' }} />
              <p className="text-sm font-semibold" style={{ color: '#34d399' }}>
                Parceiro já vinculado! ✓
              </p>
            </div>
          )}

          {error && <ErrorMsg msg={error} />}
          {saved && <SavedMsg msg="Parceiro vinculado com sucesso!" />}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {!partnerLinked ? (
            <>
              <SaveBtn
                label={partnerCode.length === 6 ? 'VINCULAR E CONTINUAR' : 'VINCULAR PARCEIRO'}
                loading={saving}
                disabled={partnerCode.length !== 6}
                onClick={() => flash(savePartner)}
                color="#ec4899"
              />
              <button onClick={advance} className="text-xs py-1.5" style={{ color: '#374151' }}>
                Vincular depois
              </button>
            </>
          ) : (
            <SaveBtn label="CONTINUAR" onClick={advance} color="#ec4899" />
          )}
        </div>
      </StepCard>
    </Screen>
  )

  // ── Step 4: Selfie + fotos corporais opcionais ─────────────────────────────
  if (step === 4) {
    const bodyPhotoConfig = [
      { key: 'front', label: 'Frente', hint: 'De frente, braços ao lado do corpo' },
      { key: 'side',  label: 'Lado',   hint: 'Perfil direito ou esquerdo' },
      { key: 'back',  label: 'Costas', hint: 'De costas, postura ereta' },
    ]
    const bodyCount = Object.values(photos).filter(Boolean).length
    const hasAnything = selfieFile || bodyCount > 0

    return (
      <Screen glow="#3b82f6">
        <ProgressDots total={TOTAL} current={4} />
        <StepCard icon={Camera} badge="MISSÃO 04 / 04" title="SUA FOTO" color="#60a5fa" glow="#3b82f6">

          <Typewriter
            text="▸ Adicione uma selfie para personalizar seu perfil. As fotos corporais são opcionais e ajudam na sua avaliação."
            speed={16} color="#93c5fd"
          />

          {/* ── Regras da selfie ── */}
          <div className="mt-3 rounded-xl px-3 py-2.5"
            style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)' }}>
            <p className="text-xs font-bold mb-1.5" style={{ color: '#93c5fd', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.08em' }}>
              REGRAS DA SELFIE
            </p>
            <ul className="text-xs leading-relaxed space-y-0.5" style={{ color: '#9ca3af' }}>
              <li>✓ Rosto bem iluminado e visível</li>
              <li>✓ Mostre seu melhor sorriso 😄</li>
              <li>✗ Sem óculos (escuros ou de grau)</li>
              <li>✗ Sem boné, touca, capuz ou nada cobrindo a cabeça</li>
              <li>✗ Sem máscara ou objetos cobrindo o rosto</li>
            </ul>
          </div>

          {/* ── SELFIE (destaque) ── */}
          <div className="mt-4">
            <input ref={selfieRef} type="file" accept="image/*" capture="user"
              onChange={handleSelfieSelect}
              style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} />
            <input ref={selfieGalRef} type="file" accept="image/*"
              onChange={handleSelfieSelect}
              style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} />

            {selfiePreview ? (
              <div className="flex items-center gap-4 p-3 rounded-2xl"
                style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.3)' }}>
                <div className="relative flex-shrink-0">
                  <img src={selfiePreview} alt="Selfie"
                    className="rounded-full object-cover"
                    style={{ width: 72, height: 72, border: '2px solid rgba(96,165,250,0.5)' }} />
                  {selfieUploaded && (
                    <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ background: '#10b981', border: '2px solid #07070f' }}>
                      <CheckCircle size={12} color="#fff" />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: '#60a5fa' }}>
                    {selfieUploaded ? '✓ Foto salva!' : 'Selfie selecionada'}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: '#4b5563' }}>Será usada no seu perfil</p>
                  {!selfieUploaded && (
                    <button onClick={() => { setSelfieFile(null); setSelfiePreview(null) }}
                      className="text-xs mt-1.5" style={{ color: '#f87171' }}>
                      Remover
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl overflow-hidden"
                style={{ border: '2px dashed rgba(59,130,246,0.35)', background: 'rgba(59,130,246,0.04)' }}>
                <div className="flex flex-col items-center py-6 gap-3">
                  <div className="w-16 h-16 rounded-full flex items-center justify-center"
                    style={{ background: 'rgba(59,130,246,0.1)', border: '1px dashed rgba(59,130,246,0.3)' }}>
                    <Camera size={24} style={{ color: '#60a5fa' }} />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-bold" style={{ color: '#60a5fa' }}>Adicionar foto de perfil</p>
                    <p className="text-xs mt-0.5" style={{ color: '#4b5563' }}>Selfie ou foto da galeria</p>
                  </div>
                </div>
                <div className="flex" style={{ borderTop: '1px solid rgba(59,130,246,0.15)' }}>
                  <button onClick={() => selfieRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold"
                    style={{ color: '#60a5fa', borderRight: '1px solid rgba(59,130,246,0.15)' }}>
                    <Camera size={16} /> Tirar selfie
                  </button>
                  <button onClick={() => selfieGalRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold"
                    style={{ color: '#60a5fa' }}>
                    🖼️ Da galeria
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ── FOTOS CORPORAIS (opcionais) ── */}
          <div className="mt-5">
            <div className="flex items-center gap-2 mb-3">
              <p className="text-xs uppercase tracking-widest font-bold" style={{ color: '#4b5563', fontFamily: 'Rajdhani, sans-serif' }}>
                FOTOS CORPORAIS
              </p>
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(107,114,128,0.15)', color: '#6b7280' }}>
                opcional
              </span>
            </div>
            <p className="text-xs mb-3" style={{ color: '#4b5563' }}>
              Frente, lado e costas ajudam na avaliação dos nossos profissionais.
            </p>

            <div className="flex gap-2">
              {bodyPhotoConfig.map(({ key, label }) => {
                const hasPhoto = !!photos[key]
                return (
                  <div key={key} className="flex-1">
                    <input ref={fileRefs[key]} type="file" accept="image/*"
                      onChange={e => handlePhotoSelect(key, e)}
                      style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} />
                    <input ref={cameraRefs[key]} type="file" accept="image/*" capture="environment"
                      onChange={e => handlePhotoSelect(key, e)}
                      style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} />
                    <button
                      onClick={() => hasPhoto ? null : cameraRefs[key].current?.click()}
                      className="w-full flex flex-col items-center gap-1.5 rounded-xl py-3 transition-all"
                      style={{
                        background: hasPhoto ? 'rgba(52,211,153,0.08)' : 'rgba(255,255,255,0.03)',
                        border: `1px solid ${hasPhoto ? 'rgba(52,211,153,0.3)' : 'rgba(255,255,255,0.08)'}`,
                        cursor: hasPhoto ? 'default' : 'pointer',
                        position: 'relative',
                        overflow: 'hidden',
                        padding: 0,
                      }}>
                      {previews[key] ? (
                        <>
                          <img src={previews[key]} alt={label}
                            style={{ width: '100%', aspectRatio: '3/4', objectFit: 'cover', display: 'block' }} />
                          <div className="absolute top-1 right-1">
                            <button onClick={(e) => { e.stopPropagation(); setPhotos(p => ({ ...p, [key]: null })); setPreviews(p => ({ ...p, [key]: null })) }}
                              className="w-5 h-5 rounded-full flex items-center justify-center"
                              style={{ background: 'rgba(0,0,0,0.6)' }}>
                              <X size={10} style={{ color: '#f87171' }} />
                            </button>
                          </div>
                          <p className="text-xs font-semibold py-1.5" style={{ color: '#34d399' }}>✓ {label}</p>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-1 py-4">
                          <Camera size={18} style={{ color: '#4b5563' }} />
                          <p className="text-xs" style={{ color: '#4b5563' }}>{label}</p>
                        </div>
                      )}
                    </button>
                    {!previews[key] && (
                      <button onClick={() => fileRefs[key].current?.click()}
                        className="w-full text-center py-1 text-xs"
                        style={{ color: '#4b5563' }}>galeria</button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {error && <div className="mt-3"><ErrorMsg msg={error} /></div>}
          {saved && <div className="mt-3"><SavedMsg msg="Fotos salvas com sucesso!" /></div>}

          <div className="mt-5 flex flex-col gap-2">
            {hasAnything ? (
              <SaveBtn
                label="SALVAR E CONTINUAR"
                loading={saving}
                onClick={() => flash(saveStep4)}
                color="#3b82f6"
              />
            ) : null}
            <button onClick={advance}
              className="w-full py-3 rounded-xl font-semibold text-sm"
              style={{
                background: hasAnything ? 'transparent' : 'linear-gradient(135deg, #3b82f6, #60a5fa)',
                color: hasAnything ? '#4b5563' : '#fff',
                border: hasAnything ? '1px solid rgba(255,255,255,0.06)' : 'none',
                fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.08em',
                boxShadow: hasAnything ? 'none' : '0 0 20px rgba(59,130,246,0.3)',
              }}>
              {hasAnything ? 'Pular e continuar sem salvar' : 'PULAR ESTA ETAPA →'}
            </button>
          </div>
        </StepCard>
      </Screen>
    )
  }

  // ── Step 5: Done ─────────────────────────────────────────────────────────────
  return (
    <Screen glow="#7c3aed">
      <div className="flex flex-col items-center text-center gap-6">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#3b82f6)', boxShadow: '0 0 40px rgba(124,58,237,0.5)' }}>
          <CheckCircle size={28} color="#fff" />
        </div>

        <div>
          <p className="text-xs mb-1 font-mono" style={{ color: '#4b5563' }}>[ PROTOCOLO CONCLUÍDO ]</p>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>
            SISTEMA ATIVO
          </h1>
        </div>

        <div className="w-full rounded-xl p-4 text-left"
          style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.2)' }}>
          <Typewriter
            text={`▸ Perfil configurado com sucesso.\n▸ Sistemas de monitoramento online.\n▸ Especialistas disponíveis na aba SISTEMA.\n▸ Bom treino, Caçador ${user?.name?.split(' ')[0]?.toUpperCase() || ''}.`}
            speed={20} color="#a78bfa"
          />
        </div>

        {/* Summary chips */}
        <div className="w-full flex flex-wrap gap-2 justify-center">
          {[
            user?.weight_kg && `⚖️ ${user.weight_kg}kg`,
            user?.height_cm && `📏 ${user.height_cm}cm`,
            user?.goal && `🎯 ${user.goal === 'ganho' ? 'Ganho' : user.goal === 'perda' ? 'Perda de gordura' : 'Manutenção'}`,
            user?.partner_id && `🔗 Parceiro vinculado`,
          ].filter(Boolean).map((item, i) => (
            <span key={i} className="text-xs px-3 py-1 rounded-full"
              style={{ background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)', color: '#c4b5fd' }}>
              {item}
            </span>
          ))}
        </div>

        <button onClick={finish}
          className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#3b82f6)', color: '#fff', fontFamily: 'Rajdhani, sans-serif', letterSpacing: '0.12em', boxShadow: '0 0 24px rgba(124,58,237,0.4)' }}>
          ENTRAR NO SISTEMA <Zap size={15} />
        </button>
      </div>
    </Screen>
  )
}

// ─── Shared layout pieces ─────────────────────────────────────────────────────

function Screen({ children, glow }) {
  return (
    <div className="sl-grid-bg" style={{ minHeight: '100%', background: '#07070f' }}>
      <div className="fixed pointer-events-none"
        style={{ top: -80, left: '50%', transform: 'translateX(-50%)', width: 360, height: 360, background: `radial-gradient(circle, ${glow}20, transparent 70%)`, transition: 'background 0.8s' }} />
      <div style={{ maxWidth: 420, margin: '0 auto', padding: '24px 20px 40px' }}>
        {children}
      </div>
    </div>
  )
}

function ProgressDots({ total, current }) {
  return (
    <div className="flex gap-1.5 justify-center mb-5">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="h-1 rounded-full transition-all duration-500"
          style={{ width: i === current - 1 ? 24 : 8, background: i < current ? '#7c3aed' : 'rgba(255,255,255,0.1)' }} />
      ))}
    </div>
  )
}

function ErrorMsg({ msg }) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-xl"
      style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
      <AlertCircle size={14} style={{ color: '#f87171', flexShrink: 0 }} />
      <p className="text-xs" style={{ color: '#f87171' }}>{msg}</p>
    </div>
  )
}

function SavedMsg({ msg = 'Dados salvos com sucesso!' }) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-xl"
      style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.2)' }}>
      <CheckCircle size={14} style={{ color: '#34d399', flexShrink: 0 }} />
      <p className="text-xs font-semibold" style={{ color: '#34d399' }}>{msg}</p>
    </div>
  )
}
