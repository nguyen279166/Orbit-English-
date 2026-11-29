# Orbit English

A local-first English learning cockpit. The current build has a draggable Three.js scene, short listening/speaking/writing exercises, a PostgreSQL study log, and browser-local writing drafts.

## Run locally on Windows

Requires Node.js 22.12+ and Docker Desktop with Compose. All ports bind to loopback. `.env.example` contains local-only defaults; do not reuse these credentials outside this setup.

```powershell
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --wait db
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Open <http://127.0.0.1:5173/> (use this exact origin). If you used the old demo on the same browser/origin, click **Nhập tiến độ cũ** on Flight Deck when it appears. It can be retried safely. Drafts remain in the browser for now. `docker compose stop db` stops the database without removing your study data.

## Verify

```powershell
npm.cmd run build
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:db
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

DB and E2E suites start temporary PostgreSQL containers on ports `55433` and `55434`, respectively. They do not write to the study DB. For browser tests, you can set `ORBIT_CHROME_PATH` to an installed Chrome executable instead of installing Chromium.

Read the [backend walkthrough](docs/FOUNDATION.md), [roadmap](docs/PLAN.md), and [handoff](docs/STATUS.md). The contextual flashcards, Video Lab, and AI Coach are planned, not implemented.
