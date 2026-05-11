const Database = require('better-sqlite3')
const path = require('path')
const SCHEMA = require('./schema')
const FOODS = require('./seed')

const DB_PATH = path.join(__dirname, '../../gym-couple.db')

let db

function getDb() {
  if (db) return db
  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  // Create tables
  db.exec(SCHEMA)

  // Migrations — add columns safely (fails silently if already exist)
  try { db.exec('ALTER TABLE program_exercises ADD COLUMN notes TEXT') } catch {}
  try { db.exec('ALTER TABLE program_exercises ADD COLUMN rest_seconds INTEGER DEFAULT 120') } catch {}
  try { db.exec('ALTER TABLE anamnese ADD COLUMN ai_transformation TEXT') } catch {}
  try { db.exec("ALTER TABLE anamnese ADD COLUMN status TEXT DEFAULT 'pending'") } catch {}
  try { db.exec('ALTER TABLE anamnese ADD COLUMN ai_supplements TEXT') } catch {}
  try { db.exec('ALTER TABLE anamnese ADD COLUMN ai_cardio TEXT') } catch {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS cardio_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    date TEXT NOT NULL,
    type TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    intensity TEXT DEFAULT 'moderate',
    calories_burned INTEGER,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`) } catch {}
  try { db.exec('ALTER TABLE users ADD COLUMN avatar_path TEXT') } catch {}
  try { db.exec('ALTER TABLE users ADD COLUMN onboarding_done INTEGER DEFAULT 0') } catch {}
  try { db.exec('ALTER TABLE users ADD COLUMN last_seen_at TEXT') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users(last_seen_at)') } catch {}

  // Índices de performance
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_users_partner_code ON users(partner_code)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_foods_name ON foods(name)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_meals_user_date ON meals(user_id, date)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_date ON workout_sessions(user_id, date)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_water_logs_user_date ON water_logs(user_id, date)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_cardio_sessions_user_date ON cardio_sessions(user_id, date)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_progress_entries_user_date ON progress_entries(user_id, date)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_body_photos_user ON body_photos(user_id)') } catch {}
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens(user_id)') } catch {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id),
    token      TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used       INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`) } catch {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS feed_reactions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id    INTEGER NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id),
    emoji      TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(post_id, user_id)
  )`) } catch {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS feed_comments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id    INTEGER NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id),
    content    TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )`) } catch {}
  try { db.exec(`CREATE TABLE IF NOT EXISTS anamnese (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id           INTEGER NOT NULL REFERENCES users(id),
    injuries          TEXT,
    sleep_hours       REAL DEFAULT 7,
    stress_level      INTEGER DEFAULT 3,
    work_type         TEXT DEFAULT 'sedentary',
    experience_level  TEXT DEFAULT 'beginner',
    experience_years  REAL DEFAULT 0,
    days_per_week     INTEGER DEFAULT 4,
    equipment         TEXT DEFAULT 'full_gym',
    primary_goal      TEXT DEFAULT 'hypertrophy',
    target_weight_kg  REAL,
    ai_analysis       TEXT,
    ai_body           TEXT,
    ai_program        TEXT,
    ai_diet           TEXT,
    created_at        TEXT DEFAULT (datetime('now'))
  )`) } catch {}

  // Migration: fix program_days weekday from 1-indexed (old AI output) to 0-indexed (Mon=0)
  // Only shift programs where NO day has weekday=0 (all days are 1+ = old format)
  try {
    const programs = db.prepare('SELECT DISTINCT program_id FROM program_days').all()
    for (const { program_id } of programs) {
      const minDay = db.prepare('SELECT MIN(weekday) as m FROM program_days WHERE program_id = ?').get(program_id)
      if (minDay?.m > 0) {
        db.prepare('UPDATE program_days SET weekday = weekday - 1 WHERE program_id = ?').run(program_id)
      }
    }
  } catch {}

  // Seed foods if empty
  const count = db.prepare('SELECT COUNT(*) as n FROM foods WHERE is_custom = 0').get()
  if (count.n === 0) {
    const insert = db.prepare(`
      INSERT INTO foods (name, protein_per100, carbs_per100, fat_per100, calories_per100, is_custom)
      VALUES (?, ?, ?, ?, ?, 0)
    `)
    const insertMany = db.transaction((foods) => {
      for (const f of foods) {
        insert.run(f.name, f.protein, f.carbs, f.fat, f.cal)
      }
    })
    insertMany(FOODS)
    console.log(`Seeded ${FOODS.length} foods`)
  } else {
    // Insert any new foods from seed that are missing (checked by name)
    const checkStmt = db.prepare('SELECT id FROM foods WHERE name = ? AND is_custom = 0 LIMIT 1')
    const insertStmt = db.prepare(`
      INSERT INTO foods (name, protein_per100, carbs_per100, fat_per100, calories_per100, is_custom)
      VALUES (?, ?, ?, ?, ?, 0)
    `)
    const upsertMany = db.transaction((foods) => {
      let added = 0
      for (const f of foods) {
        if (!checkStmt.get(f.name)) {
          insertStmt.run(f.name, f.protein, f.carbs, f.fat, f.cal)
          added++
        }
      }
      if (added > 0) console.log(`Added ${added} new foods from seed`)
    })
    upsertMany(FOODS)
  }

  return db
}

module.exports = { getDb }
