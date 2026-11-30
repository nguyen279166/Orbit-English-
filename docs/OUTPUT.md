# M3 — Output Studio

Speaking captures microphone input locally and uploads only after pressing Save. Recordings are capped at 4 MiB per request, stored in PostgreSQL as `BYTEA`, and served with byte-range support. For this small personal app, the database keeps audio and metadata together: a failed insert never leaves an orphan file and a database backup can include both. This is not a recommendation for large media libraries; monitor database size before changing the limit. These MIME/signature checks are a basic sanity check, not a decoder or a security scan.

Writing keeps one versioned draft and independent, immutable revision snapshots. `PUT /api/v1/output/draft` updates only when the version matches. If two tabs edit at once, the second gets `409` and can choose how to recover rather than silently overwriting the first. A revision uses a client-generated UUID so retrying the same save returns the same snapshot.

The API loads the latest 50 recordings and writing revisions, without including audio bytes in the listing. Existing Flight Deck drafts are browser-local and are not silently uploaded. Speaking uses no external speech service.

## Optional Gemini writing feedback

In Studio, open **Nhận góp ý** and confirm the upload. Orbit sends only the exact draft and task shown in the preview, not saved revisions, recordings, or other study data. The backend uses the same `GEMINI_API_KEY` as vocabulary; optional `GEMINI_WRITING_MODEL` defaults to `gemini-3.1-flash-lite`. Keep the key in the root `.env` and restart Orbit after changing it. Google may use free-tier submissions to improve its products; do not submit sensitive drafts or assignments.

`POST /api/v1/output/writing-feedback` accepts `{text, prompt, consent: true}`. An empty prompt means free writing (no task assessment); omitting the prompt uses the built-in sample for older clients. The server validates the response and drops corrections whose quote is not in the draft. Feedback is tied to both submitted fields, not saved as a revision, and does not update PostgreSQL. It covers task response when applicable, flow, and up to three prioritized edits—not an official score.

If the API key is missing, the provider rejects the request, quota is exhausted, or the call times out (20 seconds), the draft remains editable and autosave still works. Requests are not automatically retried; retry by confirming again. Only one feedback request can run at a time per API process.
