const jwt = require('jsonwebtoken')
const { getDb } = require('../db/database')

const JWT_SECRET = process.env.JWT_SECRET || 'gym-couple-secret-change-in-prod'

function createToken(userId) {
  return jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: '30d' })
}

// Throttle de writes em last_seen — 1x por usuário a cada 2 min
const _lastSeenCache = new Map()
const LAST_SEEN_THROTTLE_MS = 2 * 60 * 1000

function requireAuth(req, res, next) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token não encontrado' })
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET)
    const db = getDb()
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id)
    if (!user) return res.status(401).json({ error: 'Usuário não encontrado' })
    req.user = user
    // Atualiza last_seen_at (throttled pra não martelar o DB)
    try {
      const now = Date.now()
      const prev = _lastSeenCache.get(user.id) || 0
      if (now - prev > LAST_SEEN_THROTTLE_MS) {
        db.prepare("UPDATE users SET last_seen_at = datetime('now') WHERE id = ?").run(user.id)
        _lastSeenCache.set(user.id, now)
      }
    } catch {}
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Sessão expirada. Faça login novamente.', code: 'TOKEN_EXPIRED' })
    }
    return res.status(401).json({ error: 'Token inválido' })
  }
}

function requirePartner(req, res, next) {
  if (!req.user.partner_id) {
    return res.status(403).json({ error: 'Você ainda não tem parceiro vinculado' })
  }
  next()
}

module.exports = { createToken, requireAuth, requirePartner, JWT_SECRET }
