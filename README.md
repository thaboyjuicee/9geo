# 9geo

Native MVP development is supported without Docker.

## Native setup

1. Start PostgreSQL 15+ and create the `9geo` database/user.
2. Apply `backend/migrations/001_initial_schema.sql`.
3. Apply `002_seed_mock_round.sql`, then `004_sessions.sql` as needed.
4. Start the API:

```powershell
cd backend
$env:DATABASE_URL="postgres://9geo:9geo@localhost:5432/9geo?sslmode=disable"
go run ./cmd/api
```

5. Start the web app:

```powershell
npm run dev
```

Docker is not required for native development and Compose startup is not validated in environments without Docker.

## API

- Public: `GET /api/today`, `GET /api/challenges/archive`, `GET /api/leaderboard`
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`
- Gameplay: `GET /api/me/challenge`, `GET /api/rounds/:n`, `POST /api/rounds/:n/clues/:level/reveal`, `POST /api/rounds/:n/guess`, `GET /api/results`
- Admin: `GET /api/admin/locations`, `POST /api/admin/locations`

Gameplay round, clue, and guess endpoints accept `?challengeId=<id>` for a past published challenge from the archive. Archive runs are saved once per player for that challenge.

## Scoring

The Go scoring package uses Haversine distance with Earth radius `6371.0088 km`. Defaults are 5000 max score, 140 km decay, 0.15 km perfect radius, 12 percent per clue, and 60 percent maximum clue penalty.

## Open decisions

- Mock imagery is shipped for development. External imagery providers require licence/terms review.
- Production map tile traffic needs an approved configurable tile provider.
- Sessions are stored in PostgreSQL, but process-local session caching is also used.

An MVP geography guessing game built with Next.js, Go/Gin, PostgreSQL, and MapLibre.

## Phase 1 local development

Docker is the preferred local runtime, but Docker must be installed and running on the host.

```bash
cp .env.example .env
docker compose up --build
```

Services:

- Frontend: http://localhost:3000
- API: http://localhost:8080/healthz
- PostgreSQL: localhost:5432

For host-based development without Docker Compose, install Go and PostgreSQL, then run:

```bash
cd backend
go run ./cmd/api
```

In another terminal:

```bash
npm run dev
```

Set `DATABASE_URL` and `API_URL` as needed. The initial SQL migration is in `backend/migrations/001_initial_schema.sql`.

Apply the mock gameplay seed after the initial migration:

```powershell
psql -h localhost -U 9geo -d 9geo -f backend/migrations/002_seed_mock_round.sql
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8080` for the frontend and open `http://localhost:3000/challenge`. The first round uses mock imagery from `public/mock/location.svg`.

## Vercel deployment

The root `vercel.json` defines a Vercel Services project with the Next.js frontend at the repository root and the Go API in `backend/`. Requests under `/api/` and `/healthz` route to Go; all other public paths route to Next.js. The frontend calls `/api/...` on the same origin, so no service binding or `NEXT_PUBLIC_API_URL` is needed for Vercel. Vercel Services and its Go runtime are currently Beta.

Configure these project environment variables for all services that need them:

- `DATABASE_URL`: production PostgreSQL connection string.
- `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD`: initial admin credentials. The initial password is only used when the API creates the first admin; it does not rotate an existing account.
- `WEB_ORIGINS`: the exact public frontend origin, for example `https://9geo.vercel.app`.
- `SESSION_COOKIE_SECURE=true`.
- `SESSION_COOKIE_SAME_SITE=lax`.

Do not set `NEXT_PUBLIC_API_URL` to a localhost or external API URL for this single-domain setup. For local Docker, keep `NEXT_PUBLIC_API_URL=http://localhost:8080`.

Do not use the local values from `.env.example` in production. Create a fresh production database and apply migrations `001_initial_schema.sql` through `005_guest_play.sql` in order. The Compose-mounted migration directory initializes a fresh PostgreSQL volume; it is not an automatic migration runner for an existing production database.

## Production tile-provider decision

Map tiles are not configured in Phase 1. A production map tile provider should be selected deliberately because unrestricted public tile traffic may violate provider terms or create cost and availability risks. Keep the tile URL configurable; do not use an undocumented public tile endpoint for production.

## Imagery providers

Imagery integrations are intentionally deferred. Provider APIs and usage terms must be reviewed before implementation. The future provider abstraction should support static images and panoramas, attribution, and replaceable source references without scraping or rehosting provider content.
