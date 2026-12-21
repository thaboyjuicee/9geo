INSERT INTO users (id, display_name)
VALUES (1, 'Local Player')
ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;
INSERT INTO users (id, display_name)
VALUES (2, 'Clue Test Player')
ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;
SELECT setval('users_id_seq', GREATEST((SELECT MAX(id) FROM users), 1));

CREATE UNIQUE INDEX IF NOT EXISTS uq_locations_name ON locations(name);

INSERT INTO locations (
    name, country, region, city, latitude, longitude,
    difficulty, category, verification_status
)
VALUES (
    'Lekki Mock Location',
    'Nigeria',
    'Lagos',
    'Lekki',
    6.4394293,
    3.4713427,
    'easy',
    'mock',
    'verified'
)
ON CONFLICT (name) DO UPDATE
SET country = EXCLUDED.country,
    region = EXCLUDED.region,
    city = EXCLUDED.city,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    difficulty = EXCLUDED.difficulty,
    category = EXCLUDED.category,
    verification_status = EXCLUDED.verification_status;

CREATE UNIQUE INDEX IF NOT EXISTS uq_location_images_location_source
ON location_images(location_id, provider, source_reference);

WITH location AS (
    SELECT id FROM locations WHERE name = 'Lekki Mock Location'
)
INSERT INTO location_images (location_id, provider, source_reference, image_type, attribution)
SELECT id, 'mock', '/mock/location.svg', 'static', '9geo mock imagery'
FROM location
ON CONFLICT (location_id, provider, source_reference) DO UPDATE
SET image_type = EXCLUDED.image_type, attribution = EXCLUDED.attribution;

WITH location AS (
    SELECT id FROM locations WHERE name = 'Lekki Mock Location'
)
INSERT INTO location_clues (location_id, sort_order, text, penalty)
SELECT id, 1, 'This location is in Nigeria.', 250 FROM location
UNION ALL
SELECT id, 2, 'It is in Lagos State.', 250 FROM location
UNION ALL
SELECT id, 3, 'Look around Lekki.', 500 FROM location
ON CONFLICT (location_id, sort_order) DO UPDATE
SET text = EXCLUDED.text, penalty = EXCLUDED.penalty;

INSERT INTO daily_challenges (challenge_date, title)
VALUES (CURRENT_DATE, 'Today in Lagos')
ON CONFLICT (challenge_date) DO UPDATE SET title = EXCLUDED.title;

WITH challenge AS (
    SELECT id FROM daily_challenges WHERE challenge_date = CURRENT_DATE
),
location AS (
    SELECT id FROM locations WHERE name = 'Lekki Mock Location'
)
INSERT INTO challenge_rounds (challenge_id, location_id, round_number)
SELECT challenge.id, location.id, 1
FROM challenge, location
ON CONFLICT (challenge_id, round_number) DO UPDATE
SET location_id = EXCLUDED.location_id;
