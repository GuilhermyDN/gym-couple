const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')

router.use(requireAuth)

// GET /foods?q=frango
router.get('/', (req, res) => {
  const db = getDb()
  const q = `%${req.query.q || ''}%`
  const foods = db.prepare(`
    SELECT * FROM foods
    WHERE (is_custom=0 OR created_by=?)
      AND name LIKE ?
    ORDER BY is_custom ASC, name ASC
    LIMIT 30
  `).all(req.user.id, q)
  res.json(foods)
})

// POST /foods (custom food)
router.post('/', (req, res) => {
  const { name, protein_per100, carbs_per100, fat_per100 } = req.body
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' })
  const cal = (protein_per100 || 0) * 4 + (carbs_per100 || 0) * 4 + (fat_per100 || 0) * 9
  const db = getDb()
  const r = db.prepare(`
    INSERT INTO foods (name, protein_per100, carbs_per100, fat_per100, calories_per100, is_custom, created_by)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `).run(name, protein_per100 || 0, carbs_per100 || 0, fat_per100 || 0, cal, req.user.id)
  res.json(db.prepare('SELECT * FROM foods WHERE id=?').get(r.lastInsertRowid))
})

module.exports = router
