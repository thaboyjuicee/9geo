# 9geo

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

## Production tile-provider decision

Map tiles are not configured in Phase 1. A production map tile provider should be selected deliberately because unrestricted public tile traffic may violate provider terms or create cost and availability risks. Keep the tile URL configurable; do not use an undocumented public tile endpoint for production.

## Imagery providers

Imagery integrations are intentionally deferred. Provider APIs and usage terms must be reviewed before implementation. The future provider abstraction should support static images and panoramas, attribution, and replaceable source references without scraping or rehosting provider content.
