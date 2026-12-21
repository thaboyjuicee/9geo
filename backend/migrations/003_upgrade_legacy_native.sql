-- Legacy native-schema upgrade. This file is safe to run against both legacy
-- and supplied-schema databases.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'player';
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);

ALTER TABLE locations ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE location_images ADD COLUMN IF NOT EXISTS kind VARCHAR(20);
ALTER TABLE location_images ADD COLUMN IF NOT EXISTS url TEXT;
ALTER TABLE location_images ADD COLUMN IF NOT EXISTS panorama_url TEXT;
ALTER TABLE location_images ADD COLUMN IF NOT EXISTS provider_ref TEXT;
ALTER TABLE location_images ADD COLUMN IF NOT EXISTS license TEXT;
ALTER TABLE location_images ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE location_clues ADD COLUMN IF NOT EXISTS level INTEGER;
ALTER TABLE location_clues ADD COLUMN IF NOT EXISTS label VARCHAR(80);
CREATE UNIQUE INDEX IF NOT EXISTS location_clues_location_level_unique ON location_clues(location_id, level);

ALTER TABLE daily_challenges ADD COLUMN IF NOT EXISTS round_count INTEGER NOT NULL DEFAULT 5;
ALTER TABLE daily_challenges ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'published';
ALTER TABLE daily_challenges ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'auto';

ALTER TABLE player_attempts ADD COLUMN IF NOT EXISTS guessed_latitude DOUBLE PRECISION;
ALTER TABLE player_attempts ADD COLUMN IF NOT EXISTS guessed_longitude DOUBLE PRECISION;
ALTER TABLE player_attempts ADD COLUMN IF NOT EXISTS distance_km DOUBLE PRECISION;
ALTER TABLE player_attempts ADD COLUMN IF NOT EXISTS base_score INTEGER;
ALTER TABLE player_attempts ADD COLUMN IF NOT EXISTS clues_revealed INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='location_images' AND column_name='image_type')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='location_images' AND column_name='source_reference') THEN
    UPDATE location_images SET kind=COALESCE(kind,image_type), url=COALESCE(url,source_reference) WHERE kind IS NULL OR url IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='location_clues' AND column_name='sort_order') THEN
    UPDATE location_clues SET level=sort_order WHERE level IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='player_attempts' AND column_name='guess_latitude') THEN
    UPDATE player_attempts SET guessed_latitude=guess_latitude, guessed_longitude=guess_longitude,
      distance_km=COALESCE(distance_meters/1000.0,0), base_score=COALESCE(score,0) WHERE guessed_latitude IS NULL;
  END IF;
END $$;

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
