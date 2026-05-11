const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')

router.use(requireAuth)

// GET /water?date=YYYY-MM-DD
router.get('/', (req, res) => {
  const db = getDb()
  const date = req.query.date || new Date().toISOString().slice(0, 10)
  const weight = req.user.weight_kg || 60
  const goalGlasses = Math.ceil((weight / 20) * 4) // 1L per 20kg, 250ml per glass

  let log = db.prepare('SELECT * FROM water_logs WHERE user_id=? AND date=?').get(req.user.id, date)
  if (!log) {
    log = { user_id: req.user.id, date, glasses: 0, goal_glasses: goalGlasses }
  }
  res.json({ ...log, goal_glasses: goalGlasses })
})

// PUT /water  (upsert)
router.put('/', (req, res) => {
  const db = getDb()
  const { date, glasses } = req.body
  const d = date || new Date().toISOString().slice(0, 10)
  const weight = req.user.weight_kg || 60
  const goalGlasses = Math.ceil((weight / 20) * 4)

  db.prepare(`
    INSERT INTO water_logs (user_id, date, glasses, goal_glasses)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET glasses=excluded.glasses, goal_glasses=excluded.goal_glasses
  `).run(req.user.id, d, glasses, goalGlasses)

  res.json({ date: d, glasses, goal_glasses: goalGlasses })
})

// GET /water/history?days=7
router.get('/history', (req, res) => {
  const db = getDb()
  const days = parseInt(req.query.days) || 7
  const rows = db.prepare(`
    SELECT date, glasses, goal_glasses FROM water_logs
    WHERE user_id=? ORDER BY date DESC LIMIT ?
  `).all(req.user.id, days)
  res.json(rows)
})

// GET /water/partner
router.get('/partner', (req, res) => {
  if (!req.user.partner_id) return res.status(403).json({ error: 'Sem parceiro vinculado' })
  const db = getDb()
  const date = req.query.date || new Date().toISOString().slice(0, 10)
  const partner = db.prepare('SELECT weight_kg FROM users WHERE id=?').get(req.user.partner_id)
  const weight = partner?.weight_kg || 60
  const goalGlasses = Math.ceil((weight / 20) * 4)
  const log = db.prepare('SELECT * FROM water_logs WHERE user_id=? AND date=?').get(req.user.partner_id, date)
  res.json(log || { glasses: 0, goal_glasses: goalGlasses, date })
})

module.exports = router
