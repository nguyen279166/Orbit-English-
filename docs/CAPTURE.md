# Nhặt từ and listening audio

1. Watch YouTube on YouTube; use its own captions. Orbit neither loads a player nor reads captions. Old `#video` bookmarks open **Nhặt từ** (`#capture`).
2. Paste a word or phrase. The built-in glossary suggests Vietnamese meaning, IPA and an English example where available. Optional online lookup checks Free Dictionary API and MyMemory for terms not in the glossary and shares only the term. If IPA or an example is missing, the configured local model tries to fill it automatically. Check suggestions before saving, especially IPA and words with multiple meanings. Only a term and a Vietnamese meaning are required. There is one example field and no original-sentence or link field on the form. Existing cards keep their context and links.
3. In **Ôn thẻ**, reveal the answer and any source. Use **Tạm lưu thẻ** to remove it from the queue until a chosen recall date. It reappears on the next queue load at or after that time; the temporary archive can restore it early.

## Backend path

`POST /api/v1/cards/lookup` validates `{term, online}` and checks the local glossary first. The model receives only the normalized term and which fields are missing. Dictionary values take priority; the UI never overwrites user edits. The form waits for pending suggestions if IPA or the example is blank, then permits manual saving even if the model is unavailable. Saving does not call the model again.

`POST /api/v1/cards/capture` validates the draft with Zod, then Prisma inserts a due-now card in PostgreSQL. New form submissions deduplicate by normalized term (no source or original sentence). The API retains the older optional context fields for compatibility and never fetches source links. If a save commits but the response is lost, retrying the same card returns `409 DUPLICATE_CARD` without overwriting it.

The migration changes the source constraint to allow zero or one of lesson, legacy video ID, or URL. It does not rewrite existing rows or touch schedules/reviews. Existing lesson and video save endpoints and indexes are retained for compatibility.

`PUT /api/v1/cards/:id/recall` writes the same future timestamp to `recallAt` and `dueAt`. No timer or background job is required: `/cards/due` already filters on `dueAt <= now`. Restoring early or grading after return clears the recall marker. Both scheduling and restoring use a version check so an older tab can't overwrite a newer card. The additive migration keeps previous cards intact; older cards have no IPA or separate example unless already provided through the new save path.

## Local generation (optional)

Install [Ollama](https://ollama.com/download) separately, enable [local-only mode](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) with `OLLAMA_NO_CLOUD=1` in the Ollama process environment, then download a local model with `ollama pull qwen2.5:3b`. Add `ORBIT_VOCAB_MODEL=qwen2.5:3b` to `.env` and restart Orbit. Before sending the term, Orbit checks that the Ollama server reports a local GGUF model with no remote metadata. It calls only `127.0.0.1:11434`, with a 20-second timeout. If Ollama is stopped or fields cannot be validated, dictionary suggestions are kept and the remaining fields stay editable. Generated pronunciation is an editable suggestion, not a verified dictionary entry.

## TTS shortlist (not integrated)

- [Kokoro-82M](https://github.com/hexgrad/kokoro) ([listen to samples](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/SAMPLES.md)): Apache-2.0 weights, English US/UK voices, can run locally without a cloud key. First candidate: compare a short lesson with `af_heart` (US) and `bf_emma` (UK). For the existing original lessons, prefer testing offline pre-generation rather than adding a required runtime service.
- [Piper](https://github.com/OHF-Voice/piper1-gpl): lightweight local neural TTS; GPL-3.0 engine, model licenses vary. A useful alternative if runtime constraints matter more.
- Browser text-to-speech stays the fallback. Neither third-party runtime was installed and no private text was sent to a demo.
