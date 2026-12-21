CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name VARCHAR(80) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'player' CHECK (role IN ('player','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS locations (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  country VARCHAR(100) NOT NULL,
  region VARCHAR(100),
  city VARCHAR(100),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  difficulty VARCHAR(20) NOT NULL CHECK (difficulty IN ('easy','medium','hard')),
  category VARCHAR(50) NOT NULL,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  notes TEXT
);

CREATE TABLE IF NOT EXISTS location_images (
  id BIGSERIAL PRIMARY KEY,
  location_id BIGINT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL,
  kind VARCHAR(20) NOT NULL CHECK (kind IN ('static','panorama')),
  url TEXT,
  panorama_url TEXT,
  provider_ref TEXT,
  attribution TEXT,
  license TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS location_clues (
  id BIGSERIAL PRIMARY KEY,
  location_id BIGINT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 4),
  label VARCHAR(80) NOT NULL,
  text TEXT NOT NULL,
  UNIQUE(location_id, level)
);

CREATE TABLE IF NOT EXISTS daily_challenges (
  id BIGSERIAL PRIMARY KEY,
  challenge_date DATE NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  round_count INTEGER NOT NULL DEFAULT 5 CHECK (round_count BETWEEN 1 AND 5),
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  source VARCHAR(20) NOT NULL DEFAULT 'auto' CHECK (source IN ('auto','manual'))
);

CREATE TABLE IF NOT EXISTS challenge_rounds (
  id BIGSERIAL PRIMARY KEY,
  challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id) ON DELETE CASCADE,
  location_id BIGINT NOT NULL REFERENCES locations(id),
  round_number INTEGER NOT NULL,
  UNIQUE(challenge_id, round_number),
  UNIQUE(challenge_id, location_id)
);

CREATE TABLE IF NOT EXISTS player_attempts (
  id BIGSERIAL PRIMARY KEY,
  challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
  round_id BIGINT NOT NULL REFERENCES challenge_rounds(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  guessed_latitude DOUBLE PRECISION NOT NULL,
  guessed_longitude DOUBLE PRECISION NOT NULL,
  distance_km DOUBLE PRECISION NOT NULL,
  base_score INTEGER NOT NULL,
  score INTEGER NOT NULL,
  clues_revealed INTEGER NOT NULL DEFAULT 0,
  UNIQUE(round_id, user_id)
);

CREATE TABLE IF NOT EXISTS clue_reveals (
  id BIGSERIAL PRIMARY KEY,
  challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
  round_id BIGINT NOT NULL REFERENCES challenge_rounds(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  clue_level INTEGER NOT NULL CHECK (clue_level BETWEEN 1 AND 4),
  UNIQUE(round_id, user_id, clue_level)
);

CREATE TABLE IF NOT EXISTS challenge_results (
  id BIGSERIAL PRIMARY KEY,
  challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  display_name VARCHAR(80) NOT NULL,
  total_score INTEGER NOT NULL,
  total_distance_km DOUBLE PRECISION NOT NULL,
  rounds_played INTEGER NOT NULL,
  completed_at TIMESTAMPTZ,
  UNIQUE(challenge_id, user_id)
);

CREATE TABLE IF NOT EXISTS game_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  rounds_per_challenge INTEGER NOT NULL DEFAULT 5,
  max_score_per_round INTEGER NOT NULL DEFAULT 5000,
  decay_km DOUBLE PRECISION NOT NULL DEFAULT 140,
  perfect_radius_km DOUBLE PRECISION NOT NULL DEFAULT 0.15,
  clue_penalty_pct DOUBLE PRECISION NOT NULL DEFAULT 12,
  max_clue_penalty_pct DOUBLE PRECISION NOT NULL DEFAULT 60,
  imagery_provider VARCHAR(50) NOT NULL DEFAULT 'mock',
  map_style_url TEXT,
  map_center_lat DOUBLE PRECISION NOT NULL DEFAULT 9.082,
  map_center_lng DOUBLE PRECISION NOT NULL DEFAULT 8.6753,
  map_zoom DOUBLE PRECISION NOT NULL DEFAULT 5
);

INSERT INTO game_settings DEFAULT VALUES ON CONFLICT (id) DO NOTHING;
