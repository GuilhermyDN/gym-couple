import { useState, useEffect, useRef } from 'react'
import { Flame, Beef, Wheat, Droplet, Plus, Trash2, Camera, Search, X, ChevronDown, ChevronUp, UtensilsCrossed } from 'lucide-react'
import { api, API_ORIGIN } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { toast } from '../components/Toast'

function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) }
}

const EGG_WEIGHT_G = 50 // peso médio de 1 ovo

function getFoodType(name) {
  const n = (name || '').toLowerCase()
  if (/\bovo\b|\bovos\b|ovo de/.test(n)) return 'egg'
  if (/leite|suco|água|agua|iogurte líquido|bebida|isotônico|whey líquido|café|chá|cha|vinho|cerveja|refrigerante|achocolatado|coalhada|kefir|caldo|óleo|azeite|oleo|creme de leite|molho|vitamina|coca.cola|coca cola|pepsi|guaraná|fanta|sprite|monster|red bull|energético|energetico|refresco/.test(n)) return 'liquid'
  return 'solid'
}

function foodUnit(name) {
  const t = getFoodType(name)
  if (t === 'egg') return 'un'
  if (t === 'liquid') return 'ml'
  return 'g'
}

// Para ovos: grams salvo = unidades * EGG_WEIGHT_G
// Para liquidos: grams salvo = ml (densidade ≈ 1)
function inputToGrams(value, name) {
  if (getFoodType(name) === 'egg') return Math.round(value * EGG_WEIGHT_G)
  return value
}

function gramsToDisplay(grams, name) {
  const t = getFoodType(name)
  if (t === 'egg') return `${Math.round(grams / EGG_WEIGHT_G)} un.`
  if (t === 'liquid') return `${grams}ml`
  return `${grams}g`
}

const MEAL_TYPES = [
  { key: 'breakfast', label: 'Café da Manhã', emoji: '🌅' },
  { key: 'lunch', label: 'Almoço', emoji: '🍽️' },
  { key: 'dinner', label: 'Jantar', emoji: '🌙' },
  { key: 'snack', label: 'Lanche', emoji: '🍎' },
]


function MacroTag({ label, val, color, unit = 'g' }) {
  return (
    <div className="text-center px-2">
      <p className="text-xs" style={{ color: '#6b7280' }}>{label}</p>
      <p className="text-sm font-bold" style={{ color, fontFamily: 'Orbitron, sans-serif' }}>{Math.round(val || 0)}{unit}</p>
    </div>
  )
}

function FoodSearch({ onSelect }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [qty, setQty] = useState(100)
  const [selected, setSelected] = useState(null)

  const dSearch = useRef(debounce(async (query) => {
    if (!query) { setResults([]); return }
    setLoading(true)
    const foods = await api.foods.search(query)
    setResults(foods || [])
    setLoading(false)
  }, 400)).current

  useEffect(() => { dSearch(q) }, [q])

  const handleSelect = (food) => {
    setSelected(food)
    const t = getFoodType(food.name)
    setQty(t === 'egg' ? 1 : 100)
  }

  if (selected) {
    const unit = foodUnit(selected.name)
    const qtyNum = parseFloat(qty) || 0
    const grams = inputToGrams(qtyNum, selected.name)
    const factor = grams / 100
    const preview = {
      protein: (selected.protein_per100 * factor).toFixed(1),
      carbs: (selected.carbs_per100 * factor).toFixed(1),
      fat: (selected.fat_per100 * factor).toFixed(1),
      calories: (selected.calories_per100 * factor).toFixed(0),
    }
    const labelMap = { un: 'Unidades', ml: 'Mililitros (ml)', g: 'Gramas' }
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button onClick={() => setSelected(null)} className="p-1"><X size={16} style={{ color: '#6b7280' }} /></button>
          <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{selected.name}</p>
        </div>
        <div>
          <label className="text-xs mb-1 block" style={{ color: '#6b7280' }}>{labelMap[unit]}</label>
          <input type="number" step={unit === 'un' ? 1 : 5} min={unit === 'un' ? 1 : 5}
            value={qty}
            onChange={e => {
              const raw = e.target.value
              if (raw === '' || raw === '-') { setQty(''); return }
              const n = parseFloat(raw)
              if (!isNaN(n)) setQty(n)
            }}
            onBlur={() => {
              const n = parseFloat(qty)
              if (isNaN(n) || n <= 0) setQty(unit === 'un' ? 1 : 100)
            }} />
        </div>
        <div className="flex justify-around py-2 rounded-xl" style={{ background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.1)' }}>
          <MacroTag label="Proteína" val={preview.protein} color="#a78bfa" />
          <MacroTag label="Carbo" val={preview.carbs} color="#60a5fa" />
          <MacroTag label="Gordura" val={preview.fat} color="#34d399" />
          <MacroTag label="Kcal" val={preview.calories} color="#fb923c" unit="" />
        </div>
        <button onClick={() => onSelect(selected, grams)}
          disabled={!qtyNum || qtyNum <= 0}
          className="w-full py-2 rounded-xl text-sm font-bold"
          style={{ background: qtyNum > 0 ? 'linear-gradient(135deg, #7c3aed, #3b82f6)' : 'rgba(124,58,237,0.3)', color: '#fff', opacity: qtyNum > 0 ? 1 : 0.5 }}>
          Adicionar {qtyNum || '—'}{unit === 'un' ? ' un.' : unit}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#6b7280' }} />
        <input type="text" placeholder="Buscar alimento..." value={q} onChange={e => setQ(e.target.value)}
          style={{ paddingLeft: 36 }} />
      </div>
      {loading && <p className="text-xs text-center" style={{ color: '#6b7280' }}>Buscando...</p>}
      {results.map(food => (
        <button key={food.id} onClick={() => setSelected(food)}
          className="flex items-center justify-between p-2.5 rounded-xl text-left"
          style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
          <div>
            <p className="text-sm" style={{ color: '#e2e8f0' }}>{food.name}</p>
            <p className="text-xs" style={{ color: '#6b7280' }}>P:{food.protein_per100}g C:{food.carbs_per100}g G:{food.fat_per100}g / 100g</p>
          </div>
          <Plus size={14} style={{ color: '#a78bfa', flexShrink: 0 }} />
        </button>
      ))}
    </div>
  )
}

function MealCard({ meal, onDelete, onDeleteItem, onAddItem, onAddPhoto }) {
  const [showAdd, setShowAdd] = useState(false)
  const totalProt = meal.items?.reduce((a, i) => a + i.protein_g, 0) || 0
  const totalCarbs = meal.items?.reduce((a, i) => a + i.carbs_g, 0) || 0
  const totalFat = meal.items?.reduce((a, i) => a + i.fat_g, 0) || 0
  const totalCal = meal.items?.reduce((a, i) => a + i.calories, 0) || 0
  const type = MEAL_TYPES.find(t => t.key === meal.meal_type)
  const mealLabel = type?.label || meal.meal_type
  const mealEmoji = type?.emoji || '🍽️'

  return (
    <div className="card-border rounded-xl overflow-hidden">
      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">{mealEmoji}</span>
            <div>
              <p className="text-sm font-semibold" style={{ color: '#e2e8f0' }}>{mealLabel}</p>
              <p className="text-xs" style={{ color: '#6b7280' }}>{Math.round(totalCal)} kcal</p>
            </div>
          </div>
          <div className="flex gap-1">
            <label className="p-1.5 rounded-lg cursor-pointer" style={{ background: 'rgba(124,58,237,0.08)' }}>
              <Camera size={14} style={{ color: '#a78bfa' }} />
              <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && onAddPhoto(meal.id, e.target.files[0])} />
            </label>
            <button onClick={() => onDelete(meal.id)} className="p-1.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.05)' }}>
              <Trash2 size={14} style={{ color: '#4b5563' }} />
            </button>
          </div>
        </div>

        {meal.photo_path && (
          <img src={meal.photo_path} alt="Refeição" className="w-full rounded-lg mb-2" style={{ height: 140, objectFit: 'cover' }} />
        )}

        {/* Macros totais */}
        {meal.items?.length > 0 && (
          <div className="flex justify-around py-2 rounded-lg mb-2" style={{ background: 'rgba(255,255,255,0.02)' }}>
            <MacroTag label="Prot" val={totalProt} color="#a78bfa" />
            <MacroTag label="Carbo" val={totalCarbs} color="#60a5fa" />
            <MacroTag label="Gord" val={totalFat} color="#34d399" />
          </div>
        )}

        {/* Itens */}
        <div className="flex flex-col gap-1 mb-2">
          {(meal.items || []).map(item => (
            <div key={item.id} className="flex items-center justify-between">
              <div>
                <span className="text-xs" style={{ color: '#9ca3af' }}>{item.food_name}</span>
                <span className="text-xs ml-1" style={{ color: '#4b5563' }}>{gramsToDisplay(item.grams, item.food_name)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs" style={{ color: '#6b7280' }}>{Math.round(item.calories)}kcal</span>
                <button onClick={() => onDeleteItem(meal.id, item.id)}><X size={12} style={{ color: '#4b5563' }} /></button>
              </div>
            </div>
          ))}
        </div>

        {/* Add item */}
        {showAdd ? (
          <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <FoodSearch onSelect={(food, grams) => { onAddItem(meal.id, food.id, grams); setShowAdd(false) }} />
          </div>
        ) : (
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-1 text-xs font-semibold"
            style={{ color: '#a78bfa' }}>
            <Plus size={12} /> Adicionar alimento
          </button>
        )}
      </div>
    </div>
  )
}

function DietMealCard({ meal }) {
  const [open, setOpen] = useState(false)
  // AI returns protein_g / carbs_g / fat_g — support both naming conventions
  const prot = f => f.protein_g ?? f.protein ?? 0
  const carbs = f => f.carbs_g ?? f.carbs ?? 0
  const fat = f => f.fat_g ?? f.fat ?? 0
  const totalProt = meal.foods?.reduce((a, f) => a + prot(f), 0) || 0
  const totalCarbs = meal.foods?.reduce((a, f) => a + carbs(f), 0) || 0
  const totalFat = meal.foods?.reduce((a, f) => a + fat(f), 0) || 0

  return (
    <div className="card-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-3"
        style={{ background: 'transparent' }}
      >
        <div className="flex items-center gap-3 text-left">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)' }}>
            <UtensilsCrossed size={16} style={{ color: '#a78bfa' }} />
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: '#e2e8f0', fontFamily: 'Rajdhani, sans-serif' }}>{meal.name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              {meal.time && (
                <span className="text-xs" style={{ color: '#6b7280' }}>{meal.time}</span>
              )}
              {meal.target_calories && (
                <span className="text-xs font-bold" style={{ color: '#fb923c', fontFamily: 'Orbitron, sans-serif' }}>
                  ~{meal.target_calories} kcal
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex gap-3 mr-1">
            <MacroTag label="P" val={totalProt} color="#a78bfa" />
            <MacroTag label="C" val={totalCarbs} color="#60a5fa" />
            <MacroTag label="G" val={totalFat} color="#34d399" />
          </div>
          {open
            ? <ChevronUp size={16} style={{ color: '#6b7280', flexShrink: 0 }} />
            : <ChevronDown size={16} style={{ color: '#6b7280', flexShrink: 0 }} />}
        </div>
      </button>

      {open && (
        <div className="px-3 pb-3 flex flex-col gap-2" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          {/* macro summary row for small screens */}
          <div className="flex justify-around py-2 rounded-lg mt-2" style={{ background: 'rgba(255,255,255,0.02)' }}>
            <MacroTag label="Prot" val={totalProt} color="#a78bfa" />
            <MacroTag label="Carbo" val={totalCarbs} color="#60a5fa" />
            <MacroTag label="Gord" val={totalFat} color="#34d399" />
            {meal.target_calories && <MacroTag label="Kcal" val={meal.target_calories} color="#fb923c" unit="" />}
          </div>

          {(meal.foods || []).map((food, idx) => (
            <div key={idx} className="flex items-start justify-between py-2 px-2 rounded-lg"
              style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
              <div className="flex-1 min-w-0 mr-2">
                <p className="text-xs font-semibold" style={{ color: '#d1d5db' }}>{food.name}</p>
                {food.grams && (
                  <p className="text-xs mt-0.5" style={{ color: '#4b5563' }}>{gramsToDisplay(food.grams, food.name)}</p>
                )}
              </div>
              <div className="flex gap-3 flex-shrink-0">
                {prot(food) > 0 && <MacroTag label="P" val={prot(food)} color="#a78bfa" />}
                {carbs(food) > 0 && <MacroTag label="C" val={carbs(food)} color="#60a5fa" />}
                {fat(food) > 0 && <MacroTag label="G" val={fat(food)} color="#34d399" />}
                {food.kcal != null && <MacroTag label="kcal" val={food.kcal} color="#fb923c" unit="" />}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MyDietTab({ onNavigate }) {
  const [anamnese, setAnamnese] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await api.anamnese.latest()
        if (!cancelled) setAnamnese(data)
      } catch {
        if (!cancelled) setError('Erro ao carregar o plano alimentar.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-6 h-6 rounded-full border-2 animate-spin" style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-sm" style={{ color: '#6b7280' }}>{error}</p>
      </div>
    )
  }

  const diet = anamnese?.diet

  if (!anamnese || !diet) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 px-4 text-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)' }}>
          <UtensilsCrossed size={32} style={{ color: '#7c3aed' }} />
        </div>
        <p className="text-sm leading-relaxed" style={{ color: '#9ca3af', maxWidth: 280 }}>
          Faça sua avaliação inicial para receber um plano alimentar personalizado
        </p>
        <button
          onClick={() => onNavigate?.('anamnese')}
          className="px-6 py-3 rounded-xl font-bold text-sm"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #3b82f6)', color: '#fff', fontFamily: 'Orbitron, sans-serif' }}>
          FAZER AVALIAÇÃO
        </button>
      </div>
    )
  }

  const meals = diet.meals || []

  return (
    <div className="flex flex-col gap-4 fade-in-up">
      {/* Daily totals header */}
      <div className="card-border rounded-xl p-4">
        <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>TOTAL DIÁRIO</p>
        <div className="flex justify-around">
          {diet.daily_calories != null && <MacroTag label="Kcal" val={diet.daily_calories} color="#fb923c" unit="" />}
          {diet.protein_g != null && <MacroTag label="Proteína" val={diet.protein_g} color="#a78bfa" />}
          {diet.carbs_g != null && <MacroTag label="Carbo" val={diet.carbs_g} color="#60a5fa" />}
          {diet.fat_g != null && <MacroTag label="Gordura" val={diet.fat_g} color="#34d399" />}
        </div>
        {diet.fiber_g != null && (
          <p className="text-xs text-center mt-2" style={{ color: '#4b5563' }}>Fibras: <span style={{ color: '#6b7280' }}>{diet.fiber_g}g/dia</span></p>
        )}
        {(diet.tmb_calculated || diet.tdee_calculated) && (
          <div className="flex justify-center gap-4 mt-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            {diet.tmb_calculated && <p className="text-xs" style={{ color: '#374151' }}>TMB: <span style={{ color: '#4b5563' }}>{diet.tmb_calculated} kcal</span></p>}
            {diet.tdee_calculated && <p className="text-xs" style={{ color: '#374151' }}>TDEE: <span style={{ color: '#4b5563' }}>{diet.tdee_calculated} kcal</span></p>}
          </div>
        )}
      </div>

      {/* Budget adaptation info box */}
      {diet.budget_adaptation && (
        <div className="rounded-xl px-4 py-3 flex items-start gap-3"
          style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
          <span style={{ color: '#60a5fa', fontSize: 16, flexShrink: 0 }}>ℹ</span>
          <p className="text-xs leading-relaxed" style={{ color: '#93c5fd' }}>{diet.budget_adaptation}</p>
        </div>
      )}

      {/* Meals list */}
      {meals.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>REFEIÇÕES</p>
          {meals.map((meal, idx) => (
            <DietMealCard key={idx} meal={meal} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-center py-4" style={{ color: '#6b7280' }}>Nenhuma refeição encontrada no plano.</p>
      )}
    </div>
  )
}

export default function Macros({ onNavigate }) {
  const { user } = useAuth()
  const [tab, setTab] = useState('diary')
  const todayStr = new Date().toISOString().slice(0, 10)
  const [meals, setMeals] = useState([])
  const [summary, setSummary] = useState({ protein: 0, carbs: 0, fat: 0, calories: 0 })
  const [loading, setLoading] = useState(true)
  const [dietMeals, setDietMeals] = useState(null) // meals from anamnese plan

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await api.anamnese.latest()
        if (!cancelled && data?.diet?.meals?.length) setDietMeals(data.diet.meals)
      } catch { /* silent: plano alimentar é opcional aqui */ }
    })()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (tab === 'diary') loadMeals()
  }, [tab])

  const loadMeals = async () => {
    setLoading(true)
    try {
      const [m, s] = await Promise.all([api.meals.list(todayStr), api.meals.summary(todayStr)])
      setMeals(m || [])
      setSummary(s || { protein: 0, carbs: 0, fat: 0, calories: 0 })
    } catch {
      toast('Erro ao carregar refeições.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const createMeal = async (meal_type) => {
    try {
      const meal = await api.meals.create({ date: todayStr, meal_type })
      setMeals(p => [...p, { ...meal, items: [] }])
    } catch { /* toast já exibido pelo apiFetch */ }
  }

  const deleteMeal = async (id) => {
    const prev = meals
    setMeals(p => p.filter(m => m.id !== id)) // optimistic
    try {
      await api.meals.delete(id)
      loadMeals()
    } catch {
      setMeals(prev) // rollback
    }
  }

  const addItem = async (mealId, food_id, grams) => {
    try {
      const item = await api.meals.addItem(mealId, { food_id, grams })
      setMeals(p => p.map(m => m.id === mealId ? { ...m, items: [...(m.items || []), item] } : m))
      loadMeals()
    } catch { /* toast já exibido */ }
  }

  const deleteItem = async (mealId, itemId) => {
    const prev = meals
    setMeals(p => p.map(m => m.id === mealId ? { ...m, items: m.items.filter(i => i.id !== itemId) } : m))
    try {
      await api.meals.deleteItem(mealId, itemId)
      loadMeals()
    } catch {
      setMeals(prev) // rollback
    }
  }

  const addPhoto = async (mealId, file) => {
    try {
      const res = await api.meals.addPhoto(mealId, file)
      setMeals(p => p.map(m => m.id === mealId ? { ...m, photo_path: res.photo_path } : m))
    } catch { /* toast já exibido */ }
  }

  const TABS = [
    { key: 'diary', label: 'Diário' },
    { key: 'diet', label: 'Minha Dieta' },
  ]

  return (
    <div className="flex flex-col gap-4 fade-in-up">
      <div>
        <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>NUTRIÇÃO</p>
        <h2 className="text-xl font-bold glow-text-purple" style={{ fontFamily: 'Orbitron, sans-serif', color: '#a78bfa' }}>MACROS</h2>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
            style={{
              background: tab === t.key ? 'linear-gradient(135deg, rgba(124,58,237,0.5), rgba(59,130,246,0.5))' : 'transparent',
              color: tab === t.key ? '#a78bfa' : '#6b7280',
              border: tab === t.key ? '1px solid rgba(124,58,237,0.3)' : '1px solid transparent',
              fontFamily: 'Rajdhani, sans-serif',
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Diary Tab */}
      {tab === 'diary' && (
        <>
          {/* Daily summary */}
          <div className="card-border rounded-xl p-4">
            <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>TOTAL DO DIA</p>
            <div className="flex justify-around">
              <MacroTag label="Proteína" val={summary.protein} color="#a78bfa" />
              <MacroTag label="Carbo" val={summary.carbs} color="#60a5fa" />
              <MacroTag label="Gordura" val={summary.fat} color="#34d399" />
              <MacroTag label="Kcal" val={summary.calories} color="#fb923c" unit="" />
            </div>
          </div>

          {/* Meals */}
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 rounded-full border-2 animate-spin" style={{ borderColor: '#7c3aed', borderTopColor: 'transparent' }} />
            </div>
          ) : (
            <>
              {meals.map(meal => (
                <MealCard key={meal.id} meal={meal}
                  onDelete={deleteMeal} onDeleteItem={deleteItem}
                  onAddItem={addItem} onAddPhoto={addPhoto} />
              ))}

              {/* Add meal */}
              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-widest" style={{ color: '#6b7280', fontFamily: 'Rajdhani, sans-serif' }}>ADICIONAR REFEIÇÃO</p>
                {dietMeals ? (
                  <div className="flex flex-col gap-2">
                    {dietMeals.map((dm, idx) => {
                      const alreadyAdded = meals.some(m => m.meal_type === dm.name)
                      return (
                        <button key={idx} onClick={() => !alreadyAdded && createMeal(dm.name)}
                          disabled={alreadyAdded}
                          className="flex items-center justify-between p-3 rounded-xl text-sm font-semibold transition-all active:scale-95"
                          style={{
                            background: alreadyAdded ? 'rgba(124,58,237,0.06)' : 'rgba(255,255,255,0.02)',
                            border: alreadyAdded ? '1px solid rgba(124,58,237,0.2)' : '1px solid rgba(255,255,255,0.06)',
                            color: alreadyAdded ? '#6b7280' : '#9ca3af',
                            opacity: alreadyAdded ? 0.6 : 1,
                          }}>
                          <div className="flex items-center gap-2 text-left">
                            <span>🍽️</span>
                            <div>
                              <p style={{ color: alreadyAdded ? '#6b7280' : '#d1d5db' }}>{dm.name}</p>
                              {dm.time && <p className="text-xs" style={{ color: '#4b5563' }}>{dm.time}</p>}
                            </div>
                          </div>
                          {dm.target_calories && (
                            <span className="text-xs" style={{ color: '#fb923c', fontFamily: 'Orbitron, sans-serif' }}>
                              ~{dm.target_calories}kcal
                            </span>
                          )}
                          {alreadyAdded && <span className="text-xs" style={{ color: '#6b7280' }}>✓</span>}
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {MEAL_TYPES.map(t => (
                      <button key={t.key} onClick={() => createMeal(t.key)}
                        className="flex items-center gap-2 p-3 rounded-xl text-sm font-semibold transition-all active:scale-95"
                        style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', color: '#9ca3af' }}>
                        <span>{t.emoji}</span>
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* My Diet Tab */}
      {tab === 'diet' && <MyDietTab onNavigate={onNavigate} />}
    </div>
  )
}
