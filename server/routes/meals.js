const router = require('express').Router()
const path = require('path')
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')
const { upload } = require('../middleware/upload')

router.use(requireAuth)

function getMealsWithItems(db, userId, date) {
  const meals = db.prepare('SELECT * FROM meals WHERE user_id=? AND date=? ORDER BY created_at').all(userId, date)
  return meals.map(m => {
    const items = db.prepare('SELECT * FROM meal_items WHERE meal_id=?').all(m.id)
    const totals = items.reduce((acc, i) => ({
      protein: acc.protein + i.protein_g,
      carbs: acc.carbs + i.carbs_g,
      fat: acc.fat + i.fat_g,
      calories: acc.calories + i.calories,
    }), { protein: 0, carbs: 0, fat: 0, calories: 0 })
    return { ...m, items, totals }
  })
}

// GET /meals?date=YYYY-MM-DD
router.get('/', (req, res) => {
  const db = getDb()
  const date = req.query.date || new Date().toISOString().slice(0, 10)
  res.json(getMealsWithItems(db, req.user.id, date))
})

// GET /meals/summary?date=
router.get('/summary', (req, res) => {
  const db = getDb()
  const date = req.query.date || new Date().toISOString().slice(0, 10)
  const rows = db.prepare(`
    SELECT SUM(mi.protein_g) as protein, SUM(mi.carbs_g) as carbs,
           SUM(mi.fat_g) as fat, SUM(mi.calories) as calories
    FROM meal_items mi
    JOIN meals m ON mi.meal_id = m.id
    WHERE m.user_id=? AND m.date=?
  `).get(req.user.id, date)
  res.json(rows || { protein: 0, carbs: 0, fat: 0, calories: 0 })
})

// GET /meals/partner?date=
router.get('/partner', (req, res) => {
  if (!req.user.partner_id) return res.status(403).json({ error: 'Sem parceiro vinculado' })
  const db = getDb()
  const date = req.query.date || new Date().toISOString().slice(0, 10)
  res.json(getMealsWithItems(db, req.user.partner_id, date))
})

// POST /meals
router.post('/', (req, res) => {
  const { date, meal_type, notes } = req.body
  const db = getDb()
  const d = date || new Date().toISOString().slice(0, 10)
  const r = db.prepare('INSERT INTO meals (user_id, date, meal_type, notes) VALUES (?,?,?,?)').run(req.user.id, d, meal_type || 'lunch', notes || null)
  res.json(db.prepare('SELECT * FROM meals WHERE id=?').get(r.lastInsertRowid))
})

// POST /meals/:id/photo
router.post('/:id/photo', upload.single('photo'), (req, res) => {
  const db = getDb()
  const meal = db.prepare('SELECT * FROM meals WHERE id=? AND user_id=?').get(req.params.id, req.user.id)
  if (!meal) return res.status(404).json({ error: 'Refeição não encontrada' })
  if (!req.file) return res.status(400).json({ error: 'Foto obrigatória' })
  const photoPath = `/uploads/${req.user.id}/${req.file.filename}`
  db.prepare('UPDATE meals SET photo_path=? WHERE id=?').run(photoPath, meal.id)
  res.json({ photo_path: photoPath })
})

// DELETE /meals/:id
router.delete('/:id', (req, res) => {
  const db = getDb()
  db.prepare('DELETE FROM meals WHERE id=? AND user_id=?').run(req.params.id, req.user.id)
  res.json({ ok: true })
})

// POST /meals/:id/items
router.post('/:id/items', (req, res) => {
  const { food_id, grams } = req.body
  if (!food_id || !grams) return res.status(400).json({ error: 'food_id e grams obrigatórios' })
  const db = getDb()

  const meal = db.prepare('SELECT * FROM meals WHERE id=? AND user_id=?').get(req.params.id, req.user.id)
  if (!meal) return res.status(404).json({ error: 'Refeição não encontrada' })

  const food = db.prepare('SELECT * FROM foods WHERE id=?').get(food_id)
  if (!food) return res.status(404).json({ error: 'Alimento não encontrado' })

  const factor = grams / 100
  const r = db.prepare(`
    INSERT INTO meal_items (meal_id, food_id, food_name, grams, protein_g, carbs_g, fat_g, calories)
    VALUES (?,?,?,?,?,?,?,?)
  `).run(meal.id, food.id, food.name, grams,
    food.protein_per100 * factor,
    food.carbs_per100 * factor,
    food.fat_per100 * factor,
    food.calories_per100 * factor)

  res.json(db.prepare('SELECT * FROM meal_items WHERE id=?').get(r.lastInsertRowid))
})

// DELETE /meals/:mealId/items/:itemId
router.delete('/:mealId/items/:itemId', (req, res) => {
  const db = getDb()
  db.prepare(`
    DELETE FROM meal_items WHERE id=?
    AND meal_id IN (SELECT id FROM meals WHERE user_id=?)
  `).run(req.params.itemId, req.user.id)
  res.json({ ok: true })
})

module.exports = router
