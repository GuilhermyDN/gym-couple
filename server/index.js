require('dotenv').config()
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const path = require('path')
const fs = require('fs')
const { getDb } = require('./db/database')

const app = express()
const PORT = process.env.PORT || 3001

// Trust proxy (Nginx) — necessário para rate-limit ler IP real
app.set('trust proxy', 1)

// Init DB on startup
getDb()

const isProd = process.env.NODE_ENV === 'production'

// Security headers — CSP desabilitado pois servimos SPA inline
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }))

app.use(cors(isProd
  ? { origin: ['https://levelfit.life', 'https://www.levelfit.life'], credentials: true }
  : { origin: ['http://localhost:5173', 'http://localhost:4173', /^http:\/\/192\.168\./] }
))
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20, // 20 tentativas por IP por janela (login + register combinados)
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
})
const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1h
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas solicitações de redefinição. Tente novamente em 1 hora.' },
})
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas requisições. Aguarde um momento.' },
})
app.use('/api/', apiLimiter)

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

// Apply stricter rate limits on specific auth endpoints BEFORE mounting the router
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api/auth/forgot-password', forgotLimiter)
app.use('/api/auth/reset-password', forgotLimiter)

// Routes
app.use('/api/auth',    require('./routes/auth'))
app.use('/api/water',   require('./routes/water'))
app.use('/api/foods',   require('./routes/foods'))
app.use('/api/meals',   require('./routes/meals'))
app.use('/api/programs',require('./routes/programs'))
app.use('/api/sessions',require('./routes/sessions'))
app.use('/api/progress',require('./routes/progress'))
app.use('/api/photos',  require('./routes/photos'))
app.use('/api/feed',    require('./routes/feed'))
app.use('/api/coach',    require('./routes/coach'))
app.use('/api/anamnese', require('./routes/anamnese'))
app.use('/api/cardio',   require('./routes/cardio'))
app.use('/admin',        require('./routes/admin'))

// Serve admin dashboard HTML — localhost OU token compartilhado (?key=...)
const ADMIN_KEY = process.env.ADMIN_KEY || 'levelfit-admin-9f3bK2xP7nM4'
app.get('/admin-panel', (req, res) => {
  const ip = req.ip || req.connection.remoteAddress || ''
  const allowed = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
  const byIp = allowed.some(a => ip.includes(a))
  const byKey = req.query.key && req.query.key === ADMIN_KEY
  if (!byIp && !byKey) return res.status(403).send('Acesso restrito. Use ?key=<admin_key>')
  res.sendFile(path.join(__dirname, 'admin.html'))
})
// Proteção nas rotas /admin — localhost OU header/query key
app.use('/admin', (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || ''
  const allowed = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
  if (allowed.some(a => ip.includes(a))) return next()
  const key = req.query.key || req.headers['x-admin-key']
  if (key === ADMIN_KEY) return next()
  return res.status(403).json({ error: 'Admin auth required' })
})

const { router: pushRouter, sendPushToUser } = require('./routes/push')
app.use('/api/push', pushRouter)

app.get('/api/health', (req, res) => res.json({ ok: true, ts: new Date() }))

// Scheduled push reminders — check every hour
function scheduleReminders() {
  const db = getDb()
  const now = new Date()
  const hour = now.getHours()

  // Water reminder at 10h, 14h, 18h, 21h
  const waterHours = [10, 14, 18, 21]
  if (waterHours.includes(hour)) {
    const todayStr = now.toISOString().slice(0, 10)
    const lowWaterUsers = db.prepare(`
      SELECT DISTINCT u.id FROM users u
      LEFT JOIN water_logs wl ON wl.user_id = u.id AND wl.date = ?
      WHERE COALESCE(wl.glasses, 0) < COALESCE(wl.goal_glasses, 8) * 0.5
    `).all(todayStr)

    lowWaterUsers.forEach(({ id }) => {
      sendPushToUser(id, {
        title: '💧 MISSÃO: Hidratação',
        body: 'Caçador, você ainda não atingiu metade da sua meta de água hoje. Beba agora!',
        icon: '/icons.svg',
        tag: 'water-reminder',
      }).catch(() => {})
    })
  }

  // Workout reminder at 17h if no session today
  if (hour === 17) {
    const todayStr = now.toISOString().slice(0, 10)
    const noSessionUsers = db.prepare(`
      SELECT DISTINCT u.id FROM users u
      WHERE NOT EXISTS (
        SELECT 1 FROM workout_sessions ws WHERE ws.user_id = u.id AND ws.date = ?
      )
    `).all(todayStr)

    noSessionUsers.forEach(({ id }) => {
      sendPushToUser(id, {
        title: '🏋️ QUEST DIÁRIA: Treino',
        body: 'Nenhum treino registrado hoje. O Sistema aguarda seu progresso, Caçador.',
        icon: '/icons.svg',
        tag: 'workout-reminder',
      }).catch(() => {})
    })
  }

  // Meal reminder at 12h, 19h if no meals logged
  const mealHours = [12, 19]
  if (mealHours.includes(hour)) {
    const todayStr = now.toISOString().slice(0, 10)
    const noMealUsers = db.prepare(`
      SELECT DISTINCT u.id FROM users u
      WHERE NOT EXISTS (
        SELECT 1 FROM meals m WHERE m.user_id = u.id AND m.date = ?
      )
    `).all(todayStr)

    noMealUsers.forEach(({ id }) => {
      sendPushToUser(id, {
        title: '🍗 MISSÃO: Registrar Refeição',
        body: 'Você ainda não registrou suas refeições hoje. Macros não contados = XP perdido!',
        icon: '/icons.svg',
        tag: 'meal-reminder',
      }).catch(() => {})
    })
  }
}

// Run reminders once on startup (for dev), then every hour
setTimeout(scheduleReminders, 5000)
setInterval(scheduleReminders, 60 * 60 * 1000)

// Serve built React frontend in production
const distPath = path.join(__dirname, '../dist')
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath))
  // SPA fallback — compatible with Express 4 and 5
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads') && !req.path.startsWith('/admin')) {
      res.sendFile(path.join(distPath, 'index.html'))
    } else {
      next()
    }
  })
}

// Global error handler — captura qualquer erro não tratado nas rotas
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500
  const message = err.message || 'Erro interno do servidor'
  console.error(`[ERROR] ${req.method} ${req.path} →`, message, err.stack?.split('\n')[1] || '')
  if (res.headersSent) return next(err)
  res.status(status).json({ error: message })
})

// Erros não capturados — evita crash do processo
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err.message, err.stack)
})
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason)
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🏋️  LevelFit API rodando em http://0.0.0.0:${PORT}`)
})
