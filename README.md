# Orbit English

A local-first English learning app with a React workstation, a B1–B2 listening and reading library, contextual flashcards, a review queue, a speaking/writing studio, and a PostgreSQL study log.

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

Open <http://127.0.0.1:5173/> (use this exact origin). If you used the old demo on the same browser/origin, click **Nhập tiến độ cũ** on Flight Deck when it appears. It can be retried safely. Legacy quick-drill drafts remain untouched in browser storage but are not shown in the new UI; Studio drafts are stored in PostgreSQL. `docker compose stop db` stops the database without removing your study data.

`npm.cmd run db:seed` adds or updates the ten original B1–B2 library lessons by slug. Add `-- --with-cards` to also insert ten lesson-linked starter flashcards, due immediately for review. Re-running skips matching cards, preserving their contents, schedule and review history. Neither mode creates completions, revisions, or recordings. The built-in vocabulary lookup also works offline for selected terms.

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

Start in **Thư viện**, open a B1 or B2 lesson, and save a phrase with its example sentence. Review it under **Ôn thẻ** and check the daily review count in **Nhật ký học**. Use **Studio** to record and replay a short speaking exercise or save revisions of a writing exercise. When watching YouTube or reading elsewhere, open **Nhặt từ** (`/#capture`) to save a word or phrase with editable IPA and one English example. For automatic generation when lookup has gaps, [enable Gemini](docs/CAPTURE.md#gemini-generation-optional). AI Coach is not implemented.

Read the [backend walkthrough](docs/FOUNDATION.md), [flashcard transaction and schedule](docs/FLASHCARDS.md), [Studio storage notes](docs/OUTPUT.md), [vocabulary capture and audio options](docs/CAPTURE.md), [design follow-up](docs/DESIGN-PASS.md), [roadmap](docs/PLAN.md), and [handoff](docs/STATUS.md).

To get [AI writing feedback](docs/OUTPUT.md#optional-gemini-writing-feedback), use the same `GEMINI_API_KEY` in `.env`, then open **Studio → Nhận góp ý**. The draft is shared only when you confirm the upload.

### Optional Kokoro reading voices

For online playback, create an [Azure Speech resource](https://azure.microsoft.com/en-us/pricing/details/speech/) on **Free (F0)**, put `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` (the resource's actual region identifier) in the ignored root `.env`, then restart the API. Choose **Guy — nam Mỹ (Azure · online)** or **Ryan — nam Anh (Azure · online)** in **Giọng đọc**. The choice is opt-in; only clicking play shares the selected English text and voice with Microsoft. No cloud prefetch when saving or opening cards. Keep Kokoro installed for automatic accent-matched fallback: Azure gets one attempt (3 s API timeout, 4.5 s browser deadline) before falling back. A successful Azure clip and its local counterpart are cached separately in browser memory. No Azure account is needed to use local voices.

From the repo root:

```powershell
npm.cmd install --prefix data/kokoro-tool --ignore-scripts --no-audit --no-fund --save-exact kokoro-js@1.2.1
node scripts/prepare-kokoro.mjs
```

After setup, use **Giọng đọc** in the Library or Review. Michael is US English and George is UK English; the selection is remembered across both pages. The setup command downloads the model once. Orbit sends the selected voice and text to localhost (`POST /api/v1/speech`); the backend creates WAV audio on the CPU without network model access. After a capture is saved, Orbit starts preparing its clips; Review prepares the current and next card. The browser keeps ready clips in memory until reload or eviction. Clicking before a clip is ready can still require waiting; only one synthesis can run at once. Audio and card text are not sent to an external provider or stored by this endpoint. If the model is unavailable, choose **Trình duyệt (dự phòng)**; there is no automatic retry or voice substitution.
