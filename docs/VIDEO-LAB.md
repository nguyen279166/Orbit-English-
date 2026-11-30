# Video Lab and listening audio

1. Paste a YouTube watch, Shorts, live or `youtu.be` link. The browser opens YouTube's embedded player and prefers English captions if they are offered. If embedding is blocked, use the regular YouTube link.
2. Paste a transcript you can use, or import a local SRT/VTT file. Timestamps can reopen the player at the cue's start. Transcript text is not sent to YouTube and is not retained on navigation or reload.
3. Pick a line or highlight a phrase, add a meaning, and save. The card and source link appear in the same review queue as library cards.

## Backend path

`POST /api/v1/video/cards` receives only the video ID, term, meaning and example sentence, not the whole transcript. Zod validates the payload and PostgreSQL checks that the card points to exactly one source: a library lesson or a video. Each source has a uniqueness index on the normalized term and sentence, so retrying a completed save doesn't add a second card. The existing scheduler is unchanged. The migration adds a source column without rewriting previous study data.

## No key required

Playback uses the [YouTube embed](https://developers.google.com/youtube/player_parameters), not the Data API. The [Data API](https://developers.google.com/youtube/v3/getting-started#quota) has a default quota for features such as metadata and search; it will not make public-video transcripts available. The [caption download endpoint](https://developers.google.com/youtube/v3/docs/captions/download) requires permission to edit the video.

## TTS shortlist (not integrated)

- [Kokoro-82M](https://github.com/hexgrad/kokoro) ([listen to samples](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/SAMPLES.md)): Apache-2.0 weights, English US/UK voices, can run locally without a cloud key. First candidate: compare a short lesson with `af_heart` (US) and `bf_emma` (UK). For the existing original lessons, prefer testing offline pre-generation rather than adding a required runtime service.
- [Piper](https://github.com/OHF-Voice/piper1-gpl): lightweight local neural TTS; GPL-3.0 engine, model licenses vary. A useful alternative if runtime constraints matter more.
- Browser text-to-speech stays the fallback. Neither third-party runtime was installed and no private text was sent to a demo.
