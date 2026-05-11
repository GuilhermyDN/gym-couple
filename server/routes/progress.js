const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')

router.use(requireAuth)

router.get('/', (req, res) => {
  const db = getDb()
  res.json(db.prepare('SELECT * FROM progress_entries WHERE user_id=? ORDER BY date DESC').all(req.user.id))
})

router.post('/', (req, res) => {
  const { date, weight_kg, body_fat_pct, chest_cm, waist_cm, hip_cm, arm_cm, notes } = req.body
  const db = getDb()
  const d = date || new Date().toISOString().slice(0, 10)
  const r = db.prepare(`
    INSERT INTO progress_entries (user_id,date,weight_kg,body_fat_pct,chest_cm,waist_cm,hip_cm,arm_cm,notes)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(req.user.id, d, weight_kg || null, body_fat_pct || null, chest_cm || null, waist_cm || null, hip_cm || null, arm_cm || null, notes || null)

  // Update user weight if provided
  if (weight_kg) {
    db.prepare('UPDATE users SET weight_kg=? WHERE id=?').run(weight_kg, req.user.id)
  }

  res.json(db.prepare('SELECT * FROM progress_entries WHERE id=?').get(r.lastInsertRowid))
})

router.delete('/:id', (req, res) => {
  const db = getDb()
  db.prepare('DELETE FROM progress_entries WHERE id=? AND user_id=?').run(req.params.id, req.user.id)
  res.json({ ok: true })
})

router.get('/partner', (req, res) => {
  if (!req.user.partner_id) return res.status(403).json({ error: 'Sem parceiro vinculado' })
  const db = getDb()
  res.json(db.prepare('SELECT * FROM progress_entries WHERE user_id=? ORDER BY date DESC').all(req.user.partner_id))
})

module.exports = router
