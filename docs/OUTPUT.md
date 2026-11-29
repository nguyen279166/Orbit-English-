# M3 — Output Studio

Speaking captures microphone input locally and uploads only after pressing Save. Recordings are capped at 4 MiB per request, stored in PostgreSQL as `BYTEA`, and served with byte-range support. For this small personal app, the database keeps audio and metadata together: a failed insert never leaves an orphan file and a database backup can include both. This is not a recommendation for large media libraries; monitor database size before changing the limit. These MIME/signature checks are a basic sanity check, not a decoder or a security scan.

Writing keeps one versioned draft and independent, immutable revision snapshots. `PUT /api/v1/output/draft` updates only when the version matches. If two tabs edit at once, the second gets `409` and can choose how to recover rather than silently overwriting the first. A revision uses a client-generated UUID so retrying the same save returns the same snapshot.

The API loads the latest 50 recordings and writing revisions, without including audio bytes in the listing. Existing Flight Deck drafts are browser-local and are not silently uploaded. Studio uses no AI or external speech service.
