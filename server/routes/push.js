const express = require('express')
const router = express.Router()
const webpush = require('web-push')
const { requireAuth } = require('../middleware/auth')
const { getDb } = require('../db/database')

const VAPID_PUBLIC  = process.env.VAPID_PUBLIC_KEY  || 'BGTm6kNhrpAx5EvCVnNnP0nMNb-c982n6tf-tqztaNV_YSqIhzc1aXid0imB6vWr9IPmA7UcY-NY89ePJ8wLjn0'
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || '-h_t6pQP0Sihn4m1eKzUNwcEYLJQC1C5Gd36O23J_Og'
const VAPID_EMAIL   = process.env.VAPID_EMAIL || 'mailto:admin@gymcouple.app'

webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE)

// Ensure push_subscriptions table exists
function ensurePushTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id),
      endpoint   TEXT NOT NULL UNIQUE,
      p256dh     TEXT NOT NULL,
      auth       TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)
}

// GET /api/push/vapid-key — return public VAPID key
router.get('/vapid-key', (req, res) => {
  res.json({ publicKey: VAPID_PUBLIC })
})

// POST /api/push/subscribe — save push subscription
router.post('/subscribe', requireAuth, (req, res) => {
  const { subscription } = req.body
  if (!subscription?.endpoint) return res.status(400).json({ error: 'Subscription inválida' })

  const db = getDb()
  ensurePushTable(db)

  db.prepare(`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id
  `).run(
    req.user.id,
    subscription.endpoint,
    subscription.keys.p256dh,
    subscription.keys.auth
  )

  res.json({ ok: true })
})

// DELETE /api/push/unsubscribe
router.delete('/unsubscribe', requireAuth, (req, res) => {
  const { endpoint } = req.body
  if (!endpoint) return res.status(400).json({ error: 'Endpoint obrigatório' })
  const db = getDb()
  ensurePushTable(db)
  db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(req.user.id, endpoint)
  res.json({ ok: true })
})

// Internal helper: send push to a user
async function sendPushToUser(userId, payload) {
  const db = getDb()
  ensurePushTable(db)
  const subs = db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId)
  const results = await Promise.allSettled(
    subs.map(sub =>
      webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload)
      )
    )
  )
  // Remove expired/invalid subscriptions
  results.forEach((r, i) => {
    if (r.status === 'rejected' && (r.reason?.statusCode === 410 || r.reason?.statusCode === 404)) {
      db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(subs[i].id)
    }
  })
}

module.exports = { router, sendPushToUser, VAPID_PUBLIC }
