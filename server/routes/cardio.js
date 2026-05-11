const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')

router.use(requireAuth)

// GET /cardio?date=YYYY-MM-DD  (today's sessions)
router.get('/', (req, res) => {
  const db = getDb()
  const date = req.query.date || new Date().toISOString().slice(0, 10)
  const rows = db.prepare(
    'SELECT * FROM cardio_sessions WHERE user_id=? AND date=? ORDER BY created_at DESC'
  ).all(req.user.id, date)
  res.json(rows)
})

// GET /cardio/history?days=14
router.get('/history', (req, res) => {
  const db = getDb()
  const days = parseInt(req.query.days) || 14
  const rows = db.prepare(`
    SELECT * FROM cardio_sessions
    WHERE user_id=? AND date >= date('now', '-' || ? || ' days')
    ORDER BY date DESC, created_at DESC
  `).all(req.user.id, days)
  res.json(rows)
})

// POST /cardio
router.post('/', (req, res) => {
  const db = getDb()
  const { date, type, duration_minutes, intensity, calories_burned, notes } = req.body
  if (!type || !duration_minutes) return res.status(400).json({ error: 'type e duration_minutes obrigatórios' })

  const d = date || new Date().toISOString().slice(0, 10)
  const kcal = calories_burned || estimateCalories(duration_minutes, intensity)

  const result = db.prepare(`
    INSERT INTO cardio_sessions (user_id, date, type, duration_minutes, intensity, calories_burned, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, d, type, parseInt(duration_minutes), intensity || 'moderate', kcal, notes || null)

  res.json({ id: result.lastInsertRowid, date: d, type, duration_minutes, intensity, calories_burned: kcal })
})

// DELETE /cardio/:id
router.delete('/:id', (req, res) => {
  const db = getDb()
  db.prepare('DELETE FROM cardio_sessions WHERE id=? AND user_id=?').run(req.params.id, req.user.id)
  res.json({ ok: true })
})

function estimateCalories(minutes, intensity) {
  const rate = intensity === 'light' ? 5 : intensity === 'intense' ? 11 : 8
  return Math.round(minutes * rate)
}

module.exports = router
