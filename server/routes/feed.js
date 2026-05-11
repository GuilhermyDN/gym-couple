const router = require('express').Router()
const { getDb } = require('../db/database')
const { requireAuth } = require('../middleware/auth')
const { upload } = require('../middleware/upload')

router.use(requireAuth)

function enrichPost(db, post, userId) {
  const author = db.prepare('SELECT id, name, avatar_path FROM users WHERE id=?').get(post.user_id)

  // Reactions grouped by emoji
  const reactionRows = db.prepare(
    'SELECT emoji, COUNT(*) as count FROM feed_reactions WHERE post_id=? GROUP BY emoji'
  ).all(post.id)
  const reactions = {}
  reactionRows.forEach(r => { reactions[r.emoji] = r.count })

  // Logged-in user's reaction
  const myReaction = db.prepare(
    'SELECT emoji FROM feed_reactions WHERE post_id=? AND user_id=?'
  ).get(post.id, userId)

  // Comment count
  const { n: comment_count } = db.prepare(
    'SELECT COUNT(*) as n FROM feed_comments WHERE post_id=?'
  ).get(post.id)

  return {
    ...post,
    author_name: author?.name || 'Desconhecido',
    author_avatar: author?.avatar_path || null,
    reactions,
    my_reaction: myReaction?.emoji || null,
    comment_count: comment_count || 0,
  }
}

// GET /feed — posts do user + parceiro
router.get('/', (req, res) => {
  const db = getDb()
  let posts
  if (req.user.partner_id) {
    posts = db.prepare(`
      SELECT * FROM feed_posts
      WHERE user_id IN (?, ?)
      ORDER BY created_at DESC LIMIT 50
    `).all(req.user.id, req.user.partner_id)
  } else {
    posts = db.prepare(
      'SELECT * FROM feed_posts WHERE user_id=? ORDER BY created_at DESC LIMIT 50'
    ).all(req.user.id)
  }
  res.json(posts.map(p => enrichPost(db, p, req.user.id)))
})

// POST /feed
router.post('/', upload.single('photo'), (req, res) => {
  const { type, ref_id, caption } = req.body
  const db = getDb()
  const photoPath = req.file ? `/uploads/${req.user.id}/${req.file.filename}` : null
  const r = db.prepare(
    'INSERT INTO feed_posts (user_id, type, ref_id, caption, photo_path) VALUES (?,?,?,?,?)'
  ).run(req.user.id, type || 'check_in', ref_id || null, caption || null, photoPath)
  const post = db.prepare('SELECT * FROM feed_posts WHERE id=?').get(r.lastInsertRowid)
  res.json(enrichPost(db, post, req.user.id))
})

// DELETE /feed/:id
router.delete('/:id', (req, res) => {
  const db = getDb()
  db.prepare('DELETE FROM feed_posts WHERE id=? AND user_id=?').run(req.params.id, req.user.id)
  res.json({ ok: true })
})

// POST /feed/:id/react — toggle reaction (mesmo emoji remove, emoji diferente substitui)
router.post('/:id/react', (req, res) => {
  const db = getDb()
  const { emoji } = req.body
  const existing = db.prepare(
    'SELECT emoji FROM feed_reactions WHERE post_id=? AND user_id=?'
  ).get(req.params.id, req.user.id)

  if (existing) {
    if (existing.emoji === emoji) {
      db.prepare('DELETE FROM feed_reactions WHERE post_id=? AND user_id=?')
        .run(req.params.id, req.user.id)
    } else {
      db.prepare('UPDATE feed_reactions SET emoji=? WHERE post_id=? AND user_id=?')
        .run(emoji, req.params.id, req.user.id)
    }
  } else {
    db.prepare('INSERT INTO feed_reactions (post_id, user_id, emoji) VALUES (?,?,?)')
      .run(req.params.id, req.user.id, emoji)
  }

  const reactionRows = db.prepare(
    'SELECT emoji, COUNT(*) as count FROM feed_reactions WHERE post_id=? GROUP BY emoji'
  ).all(req.params.id)
  const reactions = {}
  reactionRows.forEach(r => { reactions[r.emoji] = r.count })
  const myReaction = db.prepare(
    'SELECT emoji FROM feed_reactions WHERE post_id=? AND user_id=?'
  ).get(req.params.id, req.user.id)

  res.json({ reactions, my_reaction: myReaction?.emoji || null })
})

// GET /feed/:id/comments
router.get('/:id/comments', (req, res) => {
  const db = getDb()
  const comments = db.prepare(`
    SELECT fc.*, u.name as author_name
    FROM feed_comments fc
    JOIN users u ON u.id = fc.user_id
    WHERE fc.post_id = ?
    ORDER BY fc.created_at ASC
  `).all(req.params.id)
  res.json(comments)
})

// POST /feed/:id/comment
router.post('/:id/comment', (req, res) => {
  const db = getDb()
  const { content } = req.body
  if (!content?.trim()) return res.status(400).json({ error: 'Comentário vazio' })
  const r = db.prepare(
    'INSERT INTO feed_comments (post_id, user_id, content) VALUES (?,?,?)'
  ).run(req.params.id, req.user.id, content.trim())
  const comment = db.prepare('SELECT * FROM feed_comments WHERE id=?').get(r.lastInsertRowid)
  const author = db.prepare('SELECT name FROM users WHERE id=?').get(req.user.id)
  res.json({ ...comment, author_name: author?.name || 'Desconhecido' })
})

module.exports = router
