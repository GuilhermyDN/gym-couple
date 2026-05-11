const express = require('express')
const router = express.Router()
const { getDb } = require('../db/database')

// Middleware: localhost OU admin key (via ?key= ou header X-Admin-Key)
function adminAuth(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || ''
  const allowed = ['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost']
  if (allowed.some(a => ip.includes(a))) return next()
  const adminKey = process.env.ADMIN_KEY || 'levelfit-admin-9f3bK2xP7nM4'
  const key = req.query.key || req.headers['x-admin-key']
  if (key === adminKey) return next()
  return res.status(403).json({ error: 'Admin auth required' })
}

router.use(adminAuth)

// GET /admin/stats — Métricas globais
router.get('/stats', (req, res) => {
  try {
    const db = getDb()
    const today = new Date().toISOString().slice(0, 10)
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
    const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)

    const stats = {
      totalUsers: db.prepare('SELECT COUNT(*) as n FROM users').get().n,
      // Ativo = abriu o app (bateu em qualquer rota autenticada) OU logou algo hoje
      activeToday: db.prepare(`
        SELECT COUNT(DISTINCT user_id) as n FROM (
          SELECT id as user_id FROM users WHERE DATE(last_seen_at) = ?
          UNION SELECT user_id FROM workout_sessions WHERE date = ?
          UNION SELECT user_id FROM meals WHERE date = ?
          UNION SELECT user_id FROM water_logs WHERE date = ?
          UNION SELECT user_id FROM cardio_sessions WHERE date = ?
        )
      `).get(today, today, today, today, today).n,
      activeThisWeek: db.prepare(`
        SELECT COUNT(DISTINCT user_id) as n FROM (
          SELECT id as user_id FROM users WHERE DATE(last_seen_at) >= ?
          UNION SELECT user_id FROM workout_sessions WHERE date >= ?
          UNION SELECT user_id FROM meals WHERE date >= ?
          UNION SELECT user_id FROM cardio_sessions WHERE date >= ?
        )
      `).get(weekAgo, weekAgo, weekAgo, weekAgo).n,
      totalWorkouts: db.prepare('SELECT COUNT(*) as n FROM workout_sessions').get().n,
      workoutsThisWeek: db.prepare('SELECT COUNT(*) as n FROM workout_sessions WHERE date >= ?').get(weekAgo).n,
      totalMeals: db.prepare('SELECT COUNT(*) as n FROM meals').get().n,
      mealsToday: db.prepare('SELECT COUNT(*) as n FROM meals WHERE date = ?').get(today).n,
      totalCardio: db.prepare('SELECT COUNT(*) as n FROM cardio_sessions').get().n,
      cardioThisWeek: db.prepare('SELECT COUNT(*) as n FROM cardio_sessions WHERE date >= ?').get(weekAgo).n,
      totalAnamneseCompleted: db.prepare("SELECT COUNT(*) as n FROM anamnese WHERE ai_program IS NOT NULL").get().n,
      newUsersThisMonth: db.prepare(`SELECT COUNT(*) as n FROM users WHERE created_at >= ?`).get(monthAgo + 'T00:00:00').n,
      linkedPartners: db.prepare('SELECT COUNT(*) as n FROM users WHERE partner_id IS NOT NULL').get().n,
    }

    // Atividade por dia (última semana) — inclui "só abriu o app" via last_seen_at
    const activityByDay = db.prepare(`
      SELECT date, COUNT(DISTINCT user_id) as users FROM (
        SELECT id as user_id, DATE(last_seen_at) as date FROM users WHERE last_seen_at IS NOT NULL AND DATE(last_seen_at) >= ?
        UNION ALL SELECT user_id, date FROM workout_sessions WHERE date >= ?
        UNION ALL SELECT user_id, date FROM meals WHERE date >= ?
        UNION ALL SELECT user_id, date FROM cardio_sessions WHERE date >= ?
      ) GROUP BY date ORDER BY date ASC
    `).all(weekAgo, weekAgo, weekAgo, weekAgo)

    res.json({ stats, activityByDay })
  } catch(e) {
    console.error('[Admin /stats]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/users — Lista todos os usuários com métricas
router.get('/users', (req, res) => {
  try {
    const db = getDb()
    const today = new Date().toISOString().slice(0, 10)
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)

    const users = db.prepare(`
      SELECT u.id, u.name, u.email, u.weight_kg, u.height_cm, u.sex, u.goal,
             u.activity, u.created_at, u.partner_id,
             u2.name as partner_name,
             a.ai_program IS NOT NULL as has_anamnese,
             a.primary_goal, a.experience_level, a.days_per_week
      FROM users u
      LEFT JOIN users u2 ON u2.id = u.partner_id
      LEFT JOIN anamnese a ON a.user_id = u.id
      ORDER BY u.created_at DESC
    `).all()

    const enriched = users.map(u => {
      const lastWorkout = db.prepare(`
        SELECT date, id FROM workout_sessions WHERE user_id = ? ORDER BY date DESC LIMIT 1
      `).get(u.id)

      const workoutsThisWeek = db.prepare(`
        SELECT COUNT(*) as n FROM workout_sessions WHERE user_id = ? AND date >= ?
      `).get(u.id, weekAgo).n

      const workoutsTotal = db.prepare(`
        SELECT COUNT(*) as n FROM workout_sessions WHERE user_id = ?
      `).get(u.id).n

      const mealsToday = db.prepare(`
        SELECT COUNT(*) as n FROM meals WHERE user_id = ? AND date = ?
      `).get(u.id, today).n

      const waterToday = db.prepare(`
        SELECT glasses, goal_glasses FROM water_logs WHERE user_id = ? AND date = ?
      `).get(u.id, today)

      const cardioThisWeek = db.prepare(`
        SELECT COUNT(*) as n, COALESCE(SUM(duration_minutes),0) as mins
        FROM cardio_sessions WHERE user_id = ? AND date >= ?
      `).get(u.id, weekAgo)

      const macrosToday = db.prepare(`
        SELECT
          COALESCE(SUM(mi.protein_g),0) as protein,
          COALESCE(SUM(mi.carbs_g),0) as carbs,
          COALESCE(SUM(mi.fat_g),0) as fat,
          COALESCE(SUM(mi.calories),0) as calories
        FROM meals m
        JOIN meal_items mi ON mi.meal_id = m.id
        WHERE m.user_id = ? AND m.date = ?
      `).get(u.id, today)

      const progressCount = db.prepare(`
        SELECT COUNT(*) as n FROM progress_entries WHERE user_id = ?
      `).get(u.id).n

      const lastProgress = db.prepare(`
        SELECT date, weight_kg FROM progress_entries WHERE user_id = ? ORDER BY date DESC LIMIT 1
      `).get(u.id)

      // Última atividade geral — usa campos que existem + last_seen_at (só abriu o app)
      const lastWorkoutDate = lastWorkout?.date || null
      const lastMealDate = db.prepare(`SELECT date FROM meals WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`).get(u.id)?.date
      const lastCardioDate = db.prepare(`SELECT date FROM cardio_sessions WHERE user_id = ? ORDER BY date DESC LIMIT 1`).get(u.id)?.date
      const lastProgressDate = lastProgress?.date
      const lastSeenDate = db.prepare(`SELECT DATE(last_seen_at) as d FROM users WHERE id = ?`).get(u.id)?.d

      const dates = [lastWorkoutDate, lastMealDate, lastCardioDate, lastProgressDate, lastSeenDate].filter(Boolean).sort().reverse()
      const lastActivity = dates[0] || null

      return {
        ...u,
        lastWorkout,
        workoutsThisWeek,
        workoutsTotal,
        mealsToday,
        waterToday: waterToday?.glasses || 0,
        waterGoal: waterToday?.goal_glasses || 8,
        cardioThisWeek: cardioThisWeek?.n || 0,
        cardioMinsThisWeek: cardioThisWeek?.mins || 0,
        macrosToday,
        progressCount,
        lastProgress,
        lastActivity,
      }
    })

    res.json(enriched)
  } catch(e) {
    console.error('[Admin /users]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/user/:id — Detalhes de um usuário
router.get('/user/:id', (req, res) => {
  try {
    const db = getDb()
    const { id } = req.params
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' })
    delete user.password

    const workouts = db.prepare(`
      SELECT ws.id, ws.date, ws.program_day_id, ws.week_number,
             pd.label as day_label,
             COUNT(ss.id) as total_sets
      FROM workout_sessions ws
      LEFT JOIN program_days pd ON pd.id = ws.program_day_id
      LEFT JOIN session_sets ss ON ss.session_id = ws.id
      WHERE ws.user_id = ?
      GROUP BY ws.id
      ORDER BY ws.date DESC LIMIT 30
    `).all(id)

    const meals = db.prepare(`
      SELECT m.id, m.date, m.meal_type, m.created_at,
             COUNT(mi.id) as items,
             COALESCE(SUM(mi.calories),0) as calories,
             COALESCE(SUM(mi.protein_g),0) as protein
      FROM meals m
      LEFT JOIN meal_items mi ON mi.meal_id = m.id
      WHERE m.user_id = ?
      GROUP BY m.id
      ORDER BY m.created_at DESC LIMIT 30
    `).all(id)

    const cardio = db.prepare(`
      SELECT * FROM cardio_sessions WHERE user_id = ? ORDER BY date DESC LIMIT 20
    `).all(id)

    const progress = db.prepare(`
      SELECT * FROM progress_entries WHERE user_id = ? ORDER BY date DESC LIMIT 20
    `).all(id)

    const waterHistory = db.prepare(`
      SELECT * FROM water_logs WHERE user_id = ? ORDER BY date DESC LIMIT 14
    `).all(id)

    const anamnese = db.prepare(`
      SELECT id, created_at, primary_goal, experience_level, days_per_week, equipment,
             injuries, sleep_hours, stress_level, work_type, target_weight_kg,
             ai_program IS NOT NULL as has_program,
             ai_diet IS NOT NULL as has_diet,
             ai_supplements IS NOT NULL as has_supplements,
             ai_cardio IS NOT NULL as has_cardio
      FROM anamnese WHERE user_id = ?
    `).get(id)

    const weightHistory = db.prepare(`
      SELECT date, weight_kg FROM progress_entries
      WHERE user_id = ? AND weight_kg IS NOT NULL
      ORDER BY date ASC LIMIT 60
    `).all(id)

    res.json({ user, workouts, meals, cardio, progress, waterHistory, anamnese, weightHistory })
  } catch(e) {
    console.error('[Admin /user/:id]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/photos/:userId — Todas as fotos corporais de um usuário
router.get('/photos/:userId', (req, res) => {
  try {
    const db = getDb()
    const photos = db.prepare(`
      SELECT id, type, file_path, taken_at
      FROM body_photos WHERE user_id = ?
      ORDER BY taken_at ASC
    `).all(req.params.userId)
    res.json(photos)
  } catch(e) {
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/all-photos — Fotos de todos os usuários agrupadas
router.get('/all-photos', (req, res) => {
  try {
    const db = getDb()
    const photos = db.prepare(`
      SELECT bp.id, bp.user_id, bp.type, bp.file_path, bp.taken_at,
             u.name as user_name
      FROM body_photos bp
      JOIN users u ON u.id = bp.user_id
      ORDER BY bp.taken_at DESC
    `).all()
    res.json(photos)
  } catch(e) {
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/anamneses — Lista todas as anamneses com status
router.get('/anamneses', (req, res) => {
  try {
    const db = getDb()

    // Todos os usuários com ou sem anamnese
    const rows = db.prepare(`
      SELECT u.id as user_id, u.name, u.email, u.weight_kg, u.height_cm, u.sex, u.created_at as user_created,
             a.id as anamnese_id, a.created_at as anamnese_created,
             a.primary_goal, a.experience_level, a.experience_years,
             a.days_per_week, a.equipment, a.work_type,
             a.injuries, a.sleep_hours, a.stress_level, a.target_weight_kg,
             a.status,
             a.ai_program IS NOT NULL as has_program,
             a.ai_diet IS NOT NULL as has_diet,
             a.ai_supplements IS NOT NULL as has_supplements,
             a.ai_cardio IS NOT NULL as has_cardio,
             a.ai_transformation IS NOT NULL as has_transformation
      FROM users u
      LEFT JOIN anamnese a ON a.user_id = u.id
      ORDER BY a.created_at DESC NULLS LAST, u.created_at DESC
    `).all()

    res.json(rows)
  } catch(e) {
    console.error('[Admin /anamneses]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/anamnese/:userId — Conteúdo completo da anamnese de um usuário
router.get('/anamnese/:userId', (req, res) => {
  try {
    const db = getDb()
    const { userId } = req.params

    const user = db.prepare('SELECT id, name, email, weight_kg, height_cm, sex, birth_date FROM users WHERE id = ?').get(userId)
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' })

    const anamnese = db.prepare('SELECT * FROM anamnese WHERE user_id = ?').get(userId)
    if (!anamnese) return res.json({ user, anamnese: null })

    // Parse JSON dos campos IA
    const parse = (field) => {
      if (!field) return null
      try { return JSON.parse(field) } catch { return field }
    }

    res.json({
      user,
      anamnese: {
        ...anamnese,
        ai_program: parse(anamnese.ai_program),
        ai_diet: parse(anamnese.ai_diet),
        ai_supplements: parse(anamnese.ai_supplements),
        ai_cardio: parse(anamnese.ai_cardio),
        ai_transformation: parse(anamnese.ai_transformation),
        ai_body: parse(anamnese.ai_body),
        ai_analysis: anamnese.ai_analysis,
      }
    })
  } catch(e) {
    console.error('[Admin /anamnese/:userId]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/reset-requests — Usuários com tokens de redefinição de senha
router.get('/reset-requests', (req, res) => {
  try {
    const db = getDb()
    const now = new Date().toISOString()

    // Pega todos os usuários e o token mais recente de cada
    const rows = db.prepare(`
      SELECT u.id as user_id, u.name, u.email,
             prt.id as token_id, prt.token, prt.expires_at, prt.used, prt.created_at as requested_at
      FROM users u
      LEFT JOIN password_reset_tokens prt ON prt.user_id = u.id
        AND prt.id = (SELECT id FROM password_reset_tokens WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1)
      ORDER BY prt.created_at DESC NULLS LAST, u.created_at DESC
    `).all()

    const enriched = rows.map(r => ({
      ...r,
      status: !r.token_id ? 'none'
             : r.used ? 'used'
             : new Date(r.expires_at) < new Date(now) ? 'expired'
             : 'pending'
    }))

    res.json(enriched)
  } catch(e) {
    console.error('[Admin /reset-requests]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// POST /admin/reset-token/:userId — Gera link de redefinição para um usuário
router.post('/reset-token/:userId', (req, res) => {
  try {
    const crypto = require('crypto')
    const db = getDb()
    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.params.userId)
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' })

    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

    db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(user.id)
    db.prepare('INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?,?,?)').run(user.id, token, expiresAt)

    console.log(`[Admin] Token de reset gerado para ${user.name} (${user.email})`)
    res.json({ token, user, expires_at: expiresAt })
  } catch(e) {
    console.error('[Admin /reset-token/:userId]', e.message)
    res.status(500).json({ error: e.message })
  }
})

// GET /admin/feed — Feed global de atividade recente
router.get('/feed', (req, res) => {
  try {
    const db = getDb()
    const limit = parseInt(req.query.limit) || 50

    // workout_sessions não tem created_at — usa date
    const workouts = db.prepare(`
      SELECT 'workout' as type, ws.user_id, u.name as user_name,
             ws.date, ws.date as created_at,
             pd.label as detail,
             COUNT(ss.id) as sets
      FROM workout_sessions ws
      JOIN users u ON u.id = ws.user_id
      LEFT JOIN program_days pd ON pd.id = ws.program_day_id
      LEFT JOIN session_sets ss ON ss.session_id = ws.id
      GROUP BY ws.id
      ORDER BY ws.date DESC LIMIT ?
    `).all(limit)

    const meals = db.prepare(`
      SELECT 'meal' as type, m.user_id, u.name as user_name,
             m.date, m.created_at,
             m.meal_type as detail,
             COALESCE(SUM(mi.calories),0) as calories
      FROM meals m
      JOIN users u ON u.id = m.user_id
      LEFT JOIN meal_items mi ON mi.meal_id = m.id
      GROUP BY m.id
      ORDER BY m.created_at DESC LIMIT ?
    `).all(limit)

    const cardio = db.prepare(`
      SELECT 'cardio' as type, cs.user_id, u.name as user_name,
             cs.date, cs.created_at,
             cs.type as detail, cs.duration_minutes, cs.intensity
      FROM cardio_sessions cs
      JOIN users u ON u.id = cs.user_id
      ORDER BY cs.created_at DESC LIMIT ?
    `).all(limit)

    // progress_entries não tem created_at — usa date
    const progress = db.prepare(`
      SELECT 'progress' as type, pe.user_id, u.name as user_name,
             pe.date, pe.date as created_at,
             pe.weight_kg as detail
      FROM progress_entries pe
      JOIN users u ON u.id = pe.user_id
      ORDER BY pe.date DESC LIMIT ?
    `).all(limit)

    const all = [...workouts, ...meals, ...cardio, ...progress]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)

    res.json(all)
  } catch(e) {
    console.error('[Admin /feed]', e.message)
    res.status(500).json({ error: e.message })
  }
})

module.exports = router
