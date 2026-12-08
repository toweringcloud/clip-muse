-- ClipMuse D1 Schema (`clip-muse` database)
-- 1. Favorite stock video ideas chosen by the child & parents
CREATE TABLE IF NOT EXISTS saved_ideas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  prop_tip TEXT NOT NULL,
  camera_mission TEXT NOT NULL,
  copy_space_tip TEXT NOT NULL,
  voice_guide_script TEXT NOT NULL,
  trend_reason TEXT NOT NULL,
  sources_json TEXT NOT NULL DEFAULT '[]',
  extra_json TEXT NOT NULL DEFAULT '{}',
  kr_title TEXT NOT NULL DEFAULT '',
  kr_tags TEXT NOT NULL DEFAULT '',
  en_title TEXT NOT NULL DEFAULT '',
  en_tags TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- 2. Favorite sound effects saved to R2 (`clip-muse` bucket), linked to an idea via `idea_title`
CREATE TABLE IF NOT EXISTS saved_sounds (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  prompt_en TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  duration_seconds REAL NOT NULL DEFAULT 3.0,
  credits_used INTEGER NOT NULL DEFAULT 120,
  idea_title TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
