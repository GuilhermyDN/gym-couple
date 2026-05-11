import { Home, Dumbbell, Users, Calculator, TrendingUp, Droplets, Zap, Activity } from 'lucide-react'

const tabs = [
  { id: 'home',    icon: Home,       label: 'Home' },
  { id: 'treino',  icon: Dumbbell,   label: 'Treino' },
  { id: 'cardio',  icon: Activity,   label: 'Cardio' },
  { id: 'macros',  icon: Calculator, label: 'Macros' },
  { id: 'evolucao',icon: TrendingUp, label: 'Evolução' },
  { id: 'agua',    icon: Droplets,   label: 'Água' },
  { id: 'coach',   icon: Zap,        label: 'Sistema' },
]

export default function BottomNav({ active, onChange }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50"
      style={{
        background: 'linear-gradient(to top, rgba(7,7,15,1) 0%, rgba(7,7,15,0.98) 100%)',
        borderTop: '1px solid rgba(124,58,237,0.2)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}>
      <div className="flex items-center justify-around px-1 py-1.5" style={{ maxWidth: 480, margin: '0 auto' }}>
        {tabs.map(({ id, icon: Icon, label }) => {
          const isActive = active === id
          const isCoach = id === 'coach'
          return (
            <button key={id} onClick={() => onChange(id)}
              className="flex flex-col items-center gap-0.5 px-1.5 py-1 rounded-xl transition-all duration-200 relative"
              style={{ minWidth: 40 }}>
              {isActive && (
                <span className="absolute -top-px left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-b"
                  style={{ background: isCoach ? 'linear-gradient(90deg, #a78bfa, #60a5fa)' : 'linear-gradient(90deg, #7c3aed, #3b82f6)' }} />
              )}
              <Icon size={isCoach ? 18 : 19} style={{
                color: isActive ? (isCoach ? '#a78bfa' : '#a78bfa') : '#4b5563',
                filter: isActive
                  ? isCoach
                    ? 'drop-shadow(0 0 8px rgba(167,139,250,1))'
                    : 'drop-shadow(0 0 6px rgba(167,139,250,0.8))'
                  : 'none',
                transition: 'all 0.2s',
              }} />
              <span style={{
                color: isActive ? '#a78bfa' : '#4b5563',
                fontSize: 9,
                fontFamily: 'Rajdhani, sans-serif',
                letterSpacing: '0.04em',
                fontWeight: isCoach ? 700 : 500,
              }}>
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
