# Nhặt từ and listening audio

1. Watch YouTube on YouTube; use its own captions. Orbit neither loads a player nor reads captions. Old `#video` bookmarks open **Nhặt từ** (`#capture`).
2. Paste a word or phrase. The built-in glossary suggests Vietnamese meaning, IPA and an English example where available. Optional online lookup checks Free Dictionary API and MyMemory for terms not in the glossary and shares only the term. Suggestions aren't context-aware; edit them before saving. Only a term and a Vietnamese meaning are required. Add an original sentence or HTTP(S) source link if useful; the original sentence is separate from the dictionary example.
3. In **Ôn thẻ**, reveal the answer and any source. Use **Tạm lưu thẻ** to remove it from the queue until a chosen recall date. It reappears on the next queue load at or after that time; the temporary archive can restore it early.

## Backend path

`POST /api/v1/cards/lookup` validates `{term, online}` and checks the local glossary first. Provider timeouts or missing entries leave fields editable. The optional sentence and link never enter the lookup request.

`POST /api/v1/cards/capture` validates the draft with Zod, then Prisma inserts a due-now card in PostgreSQL. A source link is stored as text; the server never fetches it. For manually captured cards, an expression index treats missing URLs as the same key and deduplicates by exact trimmed URL, normalized term, and trimmed original sentence. If a save commits but the response is lost, a repeat of the same context returns `409 DUPLICATE_CARD` without overwriting the card. The combined index key has a UTF-8 byte budget; shorten the link or sentence if the server returns `CARD_CONTEXT_TOO_LONG`.

The migration changes the source constraint to allow zero or one of lesson, legacy video ID, or URL. It does not rewrite existing rows or touch schedules/reviews. Existing lesson and video save endpoints and indexes are retained for compatibility.

`PUT /api/v1/cards/:id/recall` writes the same future timestamp to `recallAt` and `dueAt`. No timer or background job is required: `/cards/due` already filters on `dueAt <= now`. Restoring early or grading after return clears the recall marker. Both scheduling and restoring use a version check so an older tab can't overwrite a newer card. The additive migration keeps previous cards intact; older cards have no IPA or separate example unless already provided through the new save path.

## TTS shortlist (not integrated)

- [Kokoro-82M](https://github.com/hexgrad/kokoro) ([listen to samples](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/SAMPLES.md)): Apache-2.0 weights, English US/UK voices, can run locally without a cloud key. First candidate: compare a short lesson with `af_heart` (US) and `bf_emma` (UK). For the existing original lessons, prefer testing offline pre-generation rather than adding a required runtime service.
- [Piper](https://github.com/OHF-Voice/piper1-gpl): lightweight local neural TTS; GPL-3.0 engine, model licenses vary. A useful alternative if runtime constraints matter more.
- Browser text-to-speech stays the fallback. Neither third-party runtime was installed and no private text was sent to a demo.
