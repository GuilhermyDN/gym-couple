const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')
const { upload } = require('../middleware/upload')

router.use(requireAuth)

// POST /photos/body  (front, side, back, progress)
router.post('/body', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Foto obrigatória' })
  const { type } = req.body
  if (!['front', 'side', 'back', 'progress'].includes(type)) {
    return res.status(400).json({ error: 'Tipo deve ser: front, side, back ou progress' })
  }
  const db = getDb()
  const filePath = `/uploads/${req.user.id}/${req.file.filename}`
  const r = db.prepare('INSERT INTO body_photos (user_id, type, file_path) VALUES (?,?,?)').run(req.user.id, type, filePath)

  // Auto post to feed if progress
  if (type === 'progress') {
    db.prepare('INSERT INTO feed_posts (user_id, type, photo_path, caption) VALUES (?,?,?,?)').run(
      req.user.id, 'progress_photo', filePath, req.body.caption || 'Foto de progresso 📸'
    )
  }

  res.json(db.prepare('SELECT * FROM body_photos WHERE id=?').get(r.lastInsertRowid))
})

// GET /photos/body?type=front
router.get('/body', (req, res) => {
  const db = getDb()
  const userId = req.query.partner ? req.user.partner_id : req.user.id
  if (req.query.partner && !req.user.partner_id) return res.status(403).json({ error: 'Sem parceiro vinculado' })
  const where = req.query.type ? 'user_id=? AND type=?' : 'user_id=?'
  const params = req.query.type ? [userId, req.query.type] : [userId]
  res.json(db.prepare(`SELECT * FROM body_photos WHERE ${where} ORDER BY taken_at DESC`).all(...params))
})

module.exports = router
