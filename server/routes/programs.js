const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')

router.use(requireAuth)

function getProgramFull(db, programId) {
  const program = db.prepare('SELECT * FROM programs WHERE id=?').get(programId)
  if (!program) return null
  const days = db.prepare('SELECT * FROM program_days WHERE program_id=? ORDER BY weekday').all(programId)
  return {
    ...program,
    days: days.map(d => ({
      ...d,
      exercises: db.prepare('SELECT * FROM program_exercises WHERE program_day_id=? ORDER BY order_idx').all(d.id),
    }))
  }
}

// GET /programs
router.get('/', (req, res) => {
  const db = getDb()
  const programs = db.prepare('SELECT * FROM programs WHERE user_id=? ORDER BY active DESC, created_at DESC').all(req.user.id)
  res.json(programs)
})

// POST /programs
router.post('/', (req, res) => {
  const { name, duration_weeks } = req.body
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' })
  const db = getDb()

  // Deactivate others
  db.prepare('UPDATE programs SET active=0 WHERE user_id=?').run(req.user.id)

  const r = db.prepare('INSERT INTO programs (user_id, name, duration_weeks, active) VALUES (?,?,?,1)').run(req.user.id, name, duration_weeks || 8)
  res.json(getProgramFull(db, r.lastInsertRowid))
})

// GET /programs/:id
router.get('/:id', (req, res) => {
  const db = getDb()
  const prog = getProgramFull(db, req.params.id)
  if (!prog || prog.user_id !== req.user.id) return res.status(404).json({ error: 'Programa não encontrado' })
  res.json(prog)
})

// GET /programs/partner/active
router.get('/partner/active', (req, res) => {
  if (!req.user.partner_id) return res.status(403).json({ error: 'Sem parceiro vinculado' })
  const db = getDb()
  const prog = db.prepare('SELECT * FROM programs WHERE user_id=? AND active=1').get(req.user.partner_id)
  if (!prog) return res.json(null)
  res.json(getProgramFull(db, prog.id))
})

// POST /programs/:id/days
router.post('/:id/days', (req, res) => {
  const { weekday, label } = req.body
  const db = getDb()
  const prog = db.prepare('SELECT * FROM programs WHERE id=? AND user_id=?').get(req.params.id, req.user.id)
  if (!prog) return res.status(404).json({ error: 'Programa não encontrado' })
  const r = db.prepare('INSERT INTO program_days (program_id, weekday, label) VALUES (?,?,?)').run(prog.id, weekday, label)
  res.json(db.prepare('SELECT * FROM program_days WHERE id=?').get(r.lastInsertRowid))
})

// DELETE /programs/:id/days/:dayId
router.delete('/:id/days/:dayId', (req, res) => {
  const db = getDb()
  db.prepare(`DELETE FROM program_days WHERE id=? AND program_id IN
    (SELECT id FROM programs WHERE user_id=?)`).run(req.params.dayId, req.user.id)
  res.json({ ok: true })
})

// POST /programs/:id/days/:dayId/exercises
router.post('/:id/days/:dayId/exercises', (req, res) => {
  const { name, target_sets, target_reps, order_idx } = req.body
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' })
  const db = getDb()
  const r = db.prepare('INSERT INTO program_exercises (program_day_id, name, target_sets, target_reps, order_idx) VALUES (?,?,?,?,?)').run(req.params.dayId, name, target_sets || 4, target_reps || 10, order_idx || 0)
  res.json(db.prepare('SELECT * FROM program_exercises WHERE id=?').get(r.lastInsertRowid))
})

// PUT /programs/:id/days/:dayId/exercises/:exId
router.put('/:id/days/:dayId/exercises/:exId', (req, res) => {
  const { name, target_sets, target_reps, order_idx } = req.body
  const db = getDb()
  db.prepare('UPDATE program_exercises SET name=?, target_sets=?, target_reps=?, order_idx=? WHERE id=?').run(name, target_sets, target_reps, order_idx, req.params.exId)
  res.json(db.prepare('SELECT * FROM program_exercises WHERE id=?').get(req.params.exId))
})

// DELETE /programs/:id/days/:dayId/exercises/:exId
router.delete('/:id/days/:dayId/exercises/:exId', (req, res) => {
  const db = getDb()
  db.prepare('DELETE FROM program_exercises WHERE id=?').run(req.params.exId)
  res.json({ ok: true })
})

module.exports = router
