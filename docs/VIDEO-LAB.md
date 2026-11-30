# Video Lab and listening audio

1. Paste a YouTube watch, Shorts, live or `youtu.be` link. The browser opens YouTube's embedded player and prefers English captions if they are offered. If embedding is blocked, use the regular YouTube link.
2. Paste a transcript you can use, or import a local SRT/VTT file. Timestamps can reopen the player at the cue's start. Transcript text is not sent to YouTube and is not retained on navigation or reload.
3. Click a word or highlight a phrase. Video Lab checks the built-in glossary and suggests Vietnamese meaning, IPA and an English example where available. Turn on online lookup to check Free Dictionary API and MyMemory for terms not in the glossary. Only the selected or typed term is shared, never the cue or entire transcript. Suggestions aren't context-aware; edit a mismatched meaning or fill missing fields before saving. The original cue is kept separately from the example.
4. In Ôn thẻ, reveal the card to see the answer and source. Use **Tạm lưu thẻ** to remove it from the queue until a chosen recall date. It reappears on the next queue load at or after that time; use the temporary archive to restore it early.

## Backend path

`POST /api/v1/video/lookup` validates the term and checks the local glossary first. Provider timeouts or missing entries leave fields editable. `POST /api/v1/video/cards` persists the video ID, term, meaning, selected cue, optional IPA and optional example. Zod validates the payload and PostgreSQL checks that the card points to exactly one source. Each source has a uniqueness index on normalized term and cue, so retrying a completed save doesn't add a second card.

`PUT /api/v1/cards/:id/recall` writes the same future timestamp to `recallAt` and `dueAt`. No timer or background job is required: `/cards/due` already filters on `dueAt <= now`. Restoring early or grading after return clears the recall marker. Both scheduling and restoring use a version check so an older tab can't overwrite a newer card. The additive migration keeps previous cards intact; older cards have no IPA or separate example unless already provided through the new save path.

## No key required

Playback uses the [YouTube embed](https://developers.google.com/youtube/player_parameters), not the Data API. The [Data API](https://developers.google.com/youtube/v3/getting-started#quota) has a default quota for features such as metadata and search; it will not make public-video transcripts available. The [caption download endpoint](https://developers.google.com/youtube/v3/docs/captions/download) requires permission to edit the video.

## TTS shortlist (not integrated)

- [Kokoro-82M](https://github.com/hexgrad/kokoro) ([listen to samples](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/SAMPLES.md)): Apache-2.0 weights, English US/UK voices, can run locally without a cloud key. First candidate: compare a short lesson with `af_heart` (US) and `bf_emma` (UK). For the existing original lessons, prefer testing offline pre-generation rather than adding a required runtime service.
- [Piper](https://github.com/OHF-Voice/piper1-gpl): lightweight local neural TTS; GPL-3.0 engine, model licenses vary. A useful alternative if runtime constraints matter more.
- Browser text-to-speech stays the fallback. Neither third-party runtime was installed and no private text was sent to a demo.
