CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    display_name VARCHAR(80) NOT NULL,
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
    difficulty VARCHAR(20) NOT NULL,
    category VARCHAR(50) NOT NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS location_images (
    id BIGSERIAL PRIMARY KEY,
    location_id BIGINT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL,
    source_reference TEXT NOT NULL,
    image_type VARCHAR(20) NOT NULL CHECK (image_type IN ('static', 'panorama')),
    attribution TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS location_clues (
    id BIGSERIAL PRIMARY KEY,
    location_id BIGINT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL CHECK (sort_order >= 1),
    text TEXT NOT NULL,
    penalty NUMERIC(6,2) NOT NULL DEFAULT 0,
    UNIQUE (location_id, sort_order)
);

CREATE TABLE IF NOT EXISTS daily_challenges (
    id BIGSERIAL PRIMARY KEY,
    challenge_date DATE NOT NULL UNIQUE,
    title VARCHAR(160) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS challenge_rounds (
    id BIGSERIAL PRIMARY KEY,
    challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id) ON DELETE CASCADE,
    location_id BIGINT NOT NULL REFERENCES locations(id),
    round_number INTEGER NOT NULL CHECK (round_number >= 1),
    UNIQUE (challenge_id, round_number),
    UNIQUE (challenge_id, location_id)
);

CREATE TABLE IF NOT EXISTS player_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
    round_id BIGINT NOT NULL REFERENCES challenge_rounds(id),
    guess_latitude DOUBLE PRECISION NOT NULL CHECK (guess_latitude BETWEEN -90 AND 90),
    guess_longitude DOUBLE PRECISION NOT NULL CHECK (guess_longitude BETWEEN -180 AND 180),
    clue_ids BIGINT[] NOT NULL DEFAULT '{}',
    distance_meters DOUBLE PRECISION,
    score INTEGER,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, round_id)
);

CREATE TABLE IF NOT EXISTS player_scores (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    challenge_id BIGINT NOT NULL REFERENCES daily_challenges(id),
    total_score INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    UNIQUE (user_id, challenge_id)
);

CREATE INDEX IF NOT EXISTS idx_locations_country ON locations(country);
CREATE INDEX IF NOT EXISTS idx_location_images_location ON location_images(location_id);
CREATE INDEX IF NOT EXISTS idx_location_clues_location ON location_clues(location_id);
CREATE INDEX IF NOT EXISTS idx_challenge_rounds_challenge ON challenge_rounds(challenge_id);
CREATE INDEX IF NOT EXISTS idx_player_attempts_challenge ON player_attempts(challenge_id);
