# Nhặt từ and listening audio

1. Watch YouTube on YouTube; use its own captions. Orbit neither loads a player nor reads captions. Old `#video` bookmarks open **Nhặt từ** (`#capture`).
2. Paste a word or phrase. The built-in glossary suggests Vietnamese meaning, IPA and an English example where available. Optional online lookup checks Free Dictionary API and MyMemory for terms not in the glossary and shares only the term. If you enable **Tự sinh bằng Gemini**, Orbit asks Google to fill missing IPA or example fields. Check suggestions before saving, especially IPA and words with multiple meanings. Only a term and a Vietnamese meaning are required. Existing cards keep their context and links.
3. In **Ôn thẻ**, reveal the answer and any source. Use **Tạm lưu thẻ** to remove it from the queue until a chosen recall date. It reappears on the next queue load at or after that time; the temporary archive can restore it early.

## Backend path

`POST /api/v1/cards/lookup` validates `{term, online, generate?}` and checks the local glossary first. Without `generate: true`, no Gemini request is sent. Gemini receives only the normalized term and which fields are missing. Dictionary values take priority; the UI never overwrites user edits. The form offers **Lưu ngay, không chờ gợi ý** during lookup. Saving does not call Gemini again.

`POST /api/v1/cards/capture` validates the draft with Zod, then Prisma inserts a due-now card in PostgreSQL. New form submissions deduplicate by normalized term (no source or original sentence). The API retains the older optional context fields for compatibility and never fetches source links. If a save commits but the response is lost, retrying the same card returns `409 DUPLICATE_CARD` without overwriting it.

The migration changes the source constraint to allow zero or one of lesson, legacy video ID, or URL. It does not rewrite existing rows or touch schedules/reviews. Existing lesson and video save endpoints and indexes are retained for compatibility.

`PUT /api/v1/cards/:id/recall` writes the same future timestamp to `recallAt` and `dueAt`. No timer or background job is required: `/cards/due` already filters on `dueAt <= now`. Restoring early or grading after return clears the recall marker. Both scheduling and restoring use a version check so an older tab can't overwrite a newer card. The additive migration keeps previous cards intact; older cards have no IPA or separate example unless already provided through the new save path.

## Gemini generation (optional)

Create a key in [Google AI Studio](https://aistudio.google.com/apikey), set `GEMINI_API_KEY` in the root `.env`, then restart Orbit. Never paste the key into chat or commit it. The backend sends it only in the `x-goog-api-key` header to Google's Gemini API. `GEMINI_VOCAB_MODEL` defaults to `gemini-3.6-flash` and can be set to another compatible Gemini text model. In **Nhặt từ**, enable **Tự sinh bằng Gemini** (off by default, remembered and synced across tabs in the current browser). The toggle does not enable the separate online dictionaries. Google may use free-tier submissions to improve its products, so don't look up sensitive phrases with Gemini enabled. Gemini has a 12-second timeout and no automatic retries. Missing keys, provider or quota errors, and invalid output leave dictionary suggestions and manual entry available. Generated pronunciation is not a verified dictionary entry.

## TTS shortlist (not integrated)

- [Kokoro-82M](https://github.com/hexgrad/kokoro) ([listen to samples](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/SAMPLES.md)): Apache-2.0 weights, English US/UK voices, can run locally without a cloud key. First candidate: compare a short lesson with `af_heart` (US) and `bf_emma` (UK). For the existing original lessons, prefer testing offline pre-generation rather than adding a required runtime service.
- [Piper](https://github.com/OHF-Voice/piper1-gpl): lightweight local neural TTS; GPL-3.0 engine, model licenses vary. A useful alternative if runtime constraints matter more.
- Browser text-to-speech stays the fallback. Neither third-party runtime was installed and no private text was sent to a demo.
