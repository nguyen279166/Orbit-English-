# Orbit English

Personal English-learning app, single user and localhost only. Preserve the existing Three.js prototype until the replacement flow is verified. Product language is Vietnamese, practice content is English.

## Resume a session

1. Read `docs/PLAN.md` and `docs/STATUS.md`.
2. Check the current diff once Git is initialized. Treat unrecognized changes as user work.
3. Pick the next incomplete milestone. Read the current API contract and decision records once created. Do not claim later milestones are done without test evidence.
4. Update `docs/STATUS.md` after integration: changed files, exact verification commands/results, caveats, next step.

## Boundaries

- Modular monolith: organize by feature; use route/service/repository inside a feature when it earns its place. Start with a single API and PostgreSQL instance.
- The lead owns shared API contracts, Prisma schema/migrations, dependency changes, and integration. Parallel agents get disjoint write scopes. Review before claiming done.
- Keep the app usable without AI, keys, accounts or external content. Do not send CV, drafts, recordings or config secrets to an external service. Any future AI upload requires a separate explicit opt-in.
- Bind local services to loopback. Never commit media, database dumps or secrets. Never reset the study DB to fix tests. Do not install third-party skills or execute remote setup scripts without reviewing them first.
- Use original lesson material or sources with documented permission. Do not scrape or bundle course materials or exam books.

## Verification

Keep domain logic testable with a fixed clock. Integration tests use a real isolated test database. Browser smoke tests cover one full study loop and persistence. The current prototype can be checked with `npm.cmd run build`; add new commands to the README when implemented.
