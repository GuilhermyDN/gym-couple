const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')
const { upload } = require('../middleware/upload')

router.use(requireAuth)

function getSessionFull(db, sessionId) {
  const session = db.prepare('SELECT * FROM workout_sessions WHERE id=?').get(sessionId)
  if (!session) return null
  const sets = db.prepare('SELECT * FROM session_sets WHERE session_id=? ORDER BY exercise_name, set_number').all(sessionId)
  return { ...session, sets }
}

// GET /sessions?start=&end=
router.get('/', (req, res) => {
  const db = getDb()
  const { start, end } = req.query
  let query = 'SELECT * FROM workout_sessions WHERE user_id=?'
  const params = [req.user.id]
  if (start) { query += ' AND date >= ?'; params.push(start) }
  if (end) { query += ' AND date <= ?'; params.push(end) }
  query += ' ORDER BY date DESC LIMIT 50'
  res.json(db.prepare(query).all(...params))
})

// GET /sessions/progression/:exerciseName
router.get('/progression/:exerciseName', (req, res) => {
  const db = getDb()
  const rows = db.prepare(`
    SELECT ws.week_number, ws.date, MAX(ss.weight_kg) as max_weight, MAX(ss.reps) as max_reps
    FROM session_sets ss
    JOIN workout_sessions ws ON ss.session_id = ws.id
    WHERE ws.user_id=? AND ss.exercise_name LIKE ?
    GROUP BY ws.week_number, ws.date
    ORDER BY ws.date
  `).all(req.user.id, `%${req.params.exerciseName}%`)
  res.json(rows)
})

// POST /sessions
router.post('/', (req, res) => {
  const { program_id, program_day_id, week_number, date, notes } = req.body
  const db = getDb()
  const d = date || new Date().toISOString().slice(0, 10)
  const r = db.prepare('INSERT INTO workout_sessions (user_id, program_id, program_day_id, week_number, date, notes) VALUES (?,?,?,?,?,?)').run(req.user.id, program_id || null, program_day_id || null, week_number || null, d, notes || null)
  res.json(getSessionFull(db, r.lastInsertRowid))
})

// GET /sessions/:id
router.get('/:id', (req, res) => {
  const db = getDb()
  const session = getSessionFull(db, req.params.id)
  if (!session || session.user_id !== req.user.id) return res.status(404).json({ error: 'Sessão não encontrada' })
  res.json(session)
})

// POST /sessions/:id/photo
router.post('/:id/photo', upload.single('photo'), (req, res) => {
  const db = getDb()
  if (!req.file) return res.status(400).json({ error: 'Foto obrigatória' })
  const photoPath = `/uploads/${req.user.id}/${req.file.filename}`
  db.prepare('UPDATE workout_sessions SET photo_path=? WHERE id=? AND user_id=?').run(photoPath, req.params.id, req.user.id)

  // Auto-create feed post for workout completion
  const session = db.prepare('SELECT * FROM workout_sessions WHERE id=?').get(req.params.id)
  db.prepare('INSERT INTO feed_posts (user_id, type, ref_id, photo_path, caption) VALUES (?,?,?,?,?)').run(
    req.user.id, 'workout_complete', session.id, photoPath, `Treino concluído! 💪`
  )

  res.json({ photo_path: photoPath })
})

// POST /sessions/:id/sets  (batch)
router.post('/:id/sets', (req, res) => {
  const db = getDb()
  const session = db.prepare('SELECT * FROM workout_sessions WHERE id=? AND user_id=?').get(req.params.id, req.user.id)
  if (!session) return res.status(404).json({ error: 'Sessão não encontrada' })

  const sets = Array.isArray(req.body) ? req.body : [req.body]
  const insert = db.prepare(`
    INSERT INTO session_sets (session_id, program_exercise_id, exercise_name, set_number, weight_kg, reps, completed)
    VALUES (?,?,?,?,?,?,?)
  `)
  const insertMany = db.transaction((sets) => {
    for (const s of sets) {
      insert.run(session.id, s.program_exercise_id || null, s.exercise_name, s.set_number, s.weight_kg || null, s.reps || null, s.completed ?? 1)
    }
  })
  insertMany(sets)

  res.json(getSessionFull(db, session.id))
})

// DELETE /sessions/:id
router.delete('/:id', (req, res) => {
  const db = getDb()
  db.prepare('DELETE FROM workout_sessions WHERE id=? AND user_id=?').run(req.params.id, req.user.id)
  res.json({ ok: true })
})

// GET /sessions/partner/recent
router.get('/partner/recent', (req, res) => {
  if (!req.user.partner_id) return res.status(403).json({ error: 'Sem parceiro vinculado' })
  const db = getDb()
  const sessions = db.prepare('SELECT * FROM workout_sessions WHERE user_id=? ORDER BY date DESC LIMIT 10').all(req.user.partner_id)
  res.json(sessions)
})

module.exports = router
