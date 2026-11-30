ALTER TABLE "Card"
  ADD COLUMN "sourceUrl" TEXT,
  DROP CONSTRAINT "Card_one_source_check",
  ADD CONSTRAINT "Card_valid_source_check" CHECK (
    num_nonnulls("lessonSlug", "videoId", "sourceUrl") <= 1 AND
    ("videoId" IS NULL OR "videoId" ~ '^[A-Za-z0-9_-]{11}$') AND
    ("sourceUrl" IS NULL OR "sourceUrl" <> '')
  );

-- Manual cards may have no source. Map NULL to an empty key so retries are still unique.
CREATE UNIQUE INDEX "Card_capture_context_key"
  ON "Card" (COALESCE("sourceUrl", ''), "termKey", "sentence")
  WHERE "lessonSlug" IS NULL AND "videoId" IS NULL;
