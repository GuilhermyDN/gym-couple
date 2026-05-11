const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT UNIQUE NOT NULL,
  password     TEXT NOT NULL,
  name         TEXT NOT NULL,
  partner_code TEXT UNIQUE NOT NULL,
  partner_id   INTEGER REFERENCES users(id),
  weight_kg    REAL,
  height_cm    REAL,
  birth_date   TEXT,
  sex          TEXT,
  activity     TEXT DEFAULT 'moderado',
  goal         TEXT DEFAULT 'ganho',
  created_at   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS body_photos (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id),
  type      TEXT NOT NULL,
  file_path TEXT NOT NULL,
  taken_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS programs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id),
  name           TEXT NOT NULL,
  duration_weeks INTEGER NOT NULL DEFAULT 8,
  active         INTEGER DEFAULT 1,
  created_at     TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS program_days (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  weekday    INTEGER NOT NULL,
  label      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS program_exercises (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  program_day_id INTEGER NOT NULL REFERENCES program_days(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  target_sets    INTEGER NOT NULL DEFAULT 4,
  target_reps    INTEGER NOT NULL DEFAULT 10,
  order_idx      INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id),
  program_id     INTEGER REFERENCES programs(id),
  program_day_id INTEGER REFERENCES program_days(id),
  week_number    INTEGER,
  date           TEXT NOT NULL DEFAULT (date('now')),
  notes          TEXT,
  photo_path     TEXT
);

CREATE TABLE IF NOT EXISTS session_sets (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id          INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  program_exercise_id INTEGER REFERENCES program_exercises(id),
  exercise_name       TEXT NOT NULL,
  set_number          INTEGER NOT NULL,
  weight_kg           REAL,
  reps                INTEGER,
  completed           INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS water_logs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id),
  date         TEXT NOT NULL DEFAULT (date('now')),
  glasses      INTEGER NOT NULL DEFAULT 0,
  goal_glasses INTEGER NOT NULL DEFAULT 8,
  UNIQUE(user_id, date)
);

CREATE TABLE IF NOT EXISTS foods (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT NOT NULL,
  protein_per100  REAL NOT NULL DEFAULT 0,
  carbs_per100    REAL NOT NULL DEFAULT 0,
  fat_per100      REAL NOT NULL DEFAULT 0,
  calories_per100 REAL NOT NULL DEFAULT 0,
  is_custom       INTEGER DEFAULT 0,
  created_by      INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS meals (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  date       TEXT NOT NULL DEFAULT (date('now')),
  meal_type  TEXT NOT NULL DEFAULT 'lunch',
  photo_path TEXT,
  notes      TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS meal_items (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_id   INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  food_id   INTEGER NOT NULL REFERENCES foods(id),
  food_name TEXT NOT NULL,
  grams     REAL NOT NULL,
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g   REAL NOT NULL DEFAULT 0,
  fat_g     REAL NOT NULL DEFAULT 0,
  calories  REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS progress_entries (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id),
  date         TEXT NOT NULL DEFAULT (date('now')),
  weight_kg    REAL,
  body_fat_pct REAL,
  chest_cm     REAL,
  waist_cm     REAL,
  hip_cm       REAL,
  arm_cm       REAL,
  notes        TEXT
);

CREATE TABLE IF NOT EXISTS feed_posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  type       TEXT NOT NULL DEFAULT 'check_in',
  ref_id     INTEGER,
  caption    TEXT,
  photo_path TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_water_user_date    ON water_logs(user_id, date);
CREATE INDEX IF NOT EXISTS idx_meals_user_date    ON meals(user_id, date);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON workout_sessions(user_id, date);
CREATE INDEX IF NOT EXISTS idx_feed_created       ON feed_posts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_progress_user      ON progress_entries(user_id, date);
`

module.exports = SCHEMA
