# Orbit English — local v1

## Product goal

Open the app and know what to study today. Complete a short session, turn useful examples into cards, and see what to review next. Use the B2 test result as a starting point, not a label for all skills. Offer easier material for listening or writing without forcing the entire plan down a level. The practice loop is inspired by comprehensible input and spaced repetition, not a reproduction of SkillRise materials.

## Daily experience

- **Today / Flight Deck:** adjustable time budget; resume current work; due cards, one suggested lesson, and an optional output task. Keep the study loop keyboard-accessible.
- **Guided 15-minute practice:** listening first without text, then retell twice or write briefly, followed by due cards. Keep the guided step, quiz mistake queue, and writing focus in this browser; explicit Studio saves still use PostgreSQL.
- **Library / listening and reading:** original B1–B2 lessons with short audio or browser TTS, transcript reveal and comprehension checks; search/filter by level and topic; save example sentences as cards. Allow local notes, links, and user-provided audio; don't download from third-party URLs or crawl sites.
- **Personalized Library:** start with a learner-selected English excerpt and optional source URL saved as a reference, not fetched. Generate a level-appropriate reading and 3–5 comprehension questions with exact evidence; preview the input before Gemini and the output before saving. Saved lessons work with the local API and database, without Gemini. Later consider curated public text with documented reuse rights and labeled simulated dialogues. Keep YouTube playback and captions on YouTube; a video URL alone is not lesson content.
- **Discover:** search English Wikipedia by title or keywords, open the source separately, and carry its link into the existing excerpt form. No personal profile, interest recommender, news index, or article fetching.
- **Speaking:** warm-up prompt, timer, local recording/playback/delete and self-review. No invented pronunciation score; microphone refusal must not block a manual practice log.
- **Writing:** autosave the editable task and draft together; snapshot both in each explicit revision. Compare versions; optionally request Gemini feedback on the exact task and text after per-request consent. If there is no task, give feedback on the writing only. Explain prioritized edits with evidence from the draft; do not assign a band score or rewrite the entire piece.
- **Vocabulary:** cards sourced from lesson context or manual input, due queue, Again/Hard/Good/Easy, review history. Pick and document a scheduler with fixtures; avoid implementing two algorithms.
- **Progress and ownership:** daily activity, calendar/weekly stats by skill, goal and timezone, import old Orbit drafts/completions when available, backup/restore including recordings. Content is not gated by streaks.
- **IELTS practice:** original format-inspired prompts and timers after the core loop works. No official band score or republished materials.
- **Nhặt từ:** watch video outside Orbit, then paste a word or phrase into Orbit for editable lookup and optional Gemini suggestions for missing IPA and one English example. Gemini requires a separate opt-in and only receives the term. No source or original-sentence input, player, caption extraction, media download, or subtitle import. Preserve legacy video cards and their sources.
- **AI Coach (optional v1):** persistent text conversations, then push-to-talk and spoken replies with explicit audio-sharing consent when needed. Coach modes: casual conversation, roleplay, and correction after the user finishes. Store profile facts, message history and approved long-term learning notes separately in PostgreSQL. Send only selected profile/context, a bounded set of recent turns and a thread summary where helpful. Proposed memories are reviewable/editable/deletable; no CV import, no unrelated personal data, no transcript, draft or recording automatically uploaded. Make histories resumable after restart; removing a remembered fact excludes it from future context, with a clear distinction between deleting a memory and deleting its source chat. Simulate a provider in tests and provide a usable no-provider state.

## Art direction

Treat the workspace as a study tool, not a landing page. Use plain headings, compact task rows, readable text, and one prominent next action on Today. Avoid decorative hero graphics and keep secondary controls out of the way until needed. Reserve any field-recorder treatment for functional controls. Preserve reduced motion and keyboard navigation. Validate on desktop and mobile.

## Agent ownership

Lead owns cross-module contracts, schema/migrations and integration. Four core subagent roles: Backend (domain, storage, APIs), Studio (web and learning UI), Integrations (Coach and dictionary provider boundaries), and QA (browser flows, failure paths, Windows setup). Run in batches with non-overlapping write scopes, not all at once. Reuse the existing read-only Reviewer profile at milestone gates or ask QA to report risks; it is not a standing fifth implementer. Use a scoped General agent for Integrations until a dedicated project profile is needed.

## Architecture

React + Vite + TypeScript; Express + Zod + Prisma + PostgreSQL; Vitest and Supertest for backend, Playwright for browser flows. npm workspaces: `apps/web`, `apps/api`, `packages/contracts`. `apps/api/src/modules/` groups backend features; `infra/` owns database access. Retain familiar route → service → repository within features where useful. Share API schemas/DTOs, not Prisma entities. No generic repository abstraction required.

Vite proxies `/api` in dev; the packaged app uses same-origin requests. Bind services to loopback; PostgreSQL via a dedicated Compose project/volume and separate test DB. Avoid broad CORS, validate writes from allowed origins, and don't use the app on a public interface without redesigning auth. M3 stores capped short recordings in PostgreSQL alongside metadata; reconsider managed file storage if longer recordings become important. Keep secrets and personal data out of Git.

### Backend walkthrough to write

Follow one request from UI to DB and back: `POST /api/v1/cards/:id/reviews` validates intent, checks retry key and card version, writes review and schedule together, then returns new state. Exact replay must not move schedule twice; distinct concurrent updates using the same version must not both commit. Use a DB uniqueness constraint and real PostgreSQL tests. Explain why a single user can hit this race using two tabs.

Document UTC timestamps vs the user's study day (default `Asia/Ho_Chi_Minh`), derivation of progress from events, and the tradeoff between storing audio bytes in DB and coordinating a filesystem write with a DB transaction. Backups must be tested by restoring DB and checking media playback at an isolated destination.

## Delivery milestones

| Milestone | Deliverable and exit check |
| --- | --- |
| M1 Foundation | Version the prototype; TypeScript workspaces, local Compose database, migrations + repeatable seed, typed API, readiness check. Test a study completion across browser → API → DB → refresh, including retry. |
| M2 Study loop | Library, today page, listening/reading, contextual cards and review queue. E2E covers lesson → save word → review → progress. Race tests use real Postgres. |
| M3 Output | Speaking recorder and writing revisions. Verify permission denial, media delete and reload, autosave and saved revisions. |
| M4 Connected study | Nhặt từ → source-free or contextual card → review; Coach text history, profile and approved memory → resume after reload; then push-to-talk/playback with safe fallback. Test missing lookup results, fake provider errors and removal from future AI context. |
| M5 Release | Progress, data migration, settings, backup and verified restore, UX polish and Windows setup guide. Run build, types, unit, DB integration, and browser E2E from a documented clean setup without secrets. |

Release scope excludes cloud deployment, auth/roles, billing, crawlers, queues, Redis, recommendation ML and automated IELTS scoring. Revisit only after real study use reveals a problem worth solving.
