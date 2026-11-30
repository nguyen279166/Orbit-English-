# Guided practice

- **Hôm nay → Luyện 15 phút**: choose B1/B2 for listening and either a retell or short writing. Listen and answer first, replay before revealing the transcript, then use Studio and the existing flashcard queue. The 7/5/3 split is a suggestion, not a forced timer. The browser remembers the last completed step; it does not store in-progress listening answers or unsaved recordings.
- **Studio → Phòng thu Nói**: make two attempts on the same task with a self-review checklist between them. Listen to temporary takes in the same session, explicitly save them to the local API, or use the timer without a microphone. There is no automated pronunciation score.
- **Nhật ký học → Ôn lại lỗi nghe và đọc**: incorrect checked multiple-choice answers are queued in this browser, up to 60 distinct questions. Listening items can be replayed without the transcript; reading items can reopen their saved passage. Answer correctly and mark the item reviewed to remove it. Open-ended starter questions are not automatically graded.
- **Writing**: save one optional focus for your next draft. It remains in browser storage, not in the Writing feedback request. The guided writing step suggests a prompt from the listening lesson but never changes the existing prompt or draft automatically.

## Prepared local audio

After the optional Kokoro setup, run `node scripts/prepare-practice-audio.mjs` from the repo root. This generates four ignored WAVs for the two original guided lessons in `apps/web/public/lesson-audio/`, voiced by Michael. Each lesson totals about 50 seconds. Prepare the files before a production build if they should be included in that build. Without them, the listening exercise offers the existing local Kokoro/browser speech paths. No external speech service or audio upload is involved in listening. YouTube playback and captions remain on YouTube.

The guided step, mistake queue, and writing focus use `localStorage`. They do not sync across browsers and are not part of a PostgreSQL dump. Saved recordings, Writing drafts, and flashcards continue to use PostgreSQL. Backup and restore are a separate milestone.
