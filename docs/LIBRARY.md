# Personal lessons

**Thư viện → Khám phá** searches English Wikipedia by title or keyword. Open a result in a new tab and use **Dùng link này** to fill the source link in the lesson form. You still choose and paste an excerpt; Orbit does not download the article or generate a quiz from its title. This search is not a general news index or a personalized recommender.

In **Thư viện → Tạo bài học từ văn bản**, paste 80–6,000 characters of English text you have permission to use. Pick B1 or B2 and optionally include a source URL. Review the excerpt and level before sending to Gemini; the URL is never sent to Gemini or fetched by Orbit. Preview the generated reading and answers, optionally change the title, then save. Reopen the lesson from the library and check answers to see Vietnamese explanations and evidence from the source. Local Kokoro playback is available through the existing lesson player.

## Request flow

- `POST /api/v1/lessons/search` accepts `{query}` and sends only the trimmed search string and a result limit to the official Wikipedia search endpoint. Orbit does not store the query, fetch result pages, or call Gemini. It returns only article IDs, titles, and descriptions. One search at a time, six-second timeout, no automatic retry; manual excerpt entry stays available when search fails.
- `POST /api/v1/lessons/generate` requires `{excerpt, level, consent:true}`. It uses a server-only `GEMINI_API_KEY`; `GEMINI_LIBRARY_MODEL` defaults to `gemini-3.1-flash-lite`. Only the excerpt and level go to Gemini. One request can run at a time. On quota, timeout (25 seconds), or invalid output, the text stays in the form. No automatic retry or database write. Orbit checks that each quote exists verbatim in the source, not that each quote logically proves the answer; review the preview for quality.
- `POST /api/v1/lessons` uses a client-generated UUID and validates the preview again, then saves it to PostgreSQL. Retrying with the same UUID and content does not create a duplicate. A different payload using the same UUID returns `409`. Saving does not call Gemini.
- `GET /api/v1/lessons` returns saved personal lessons alongside the starter lessons. Reading, quizzes, and the original excerpt work after restart with the local API and database running, even without Gemini or an internet connection.
