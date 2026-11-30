ALTER TABLE "Card" ALTER COLUMN "lessonSlug" DROP NOT NULL;
ALTER TABLE "Card" ADD COLUMN "videoId" TEXT;
ALTER TABLE "Card" ADD CONSTRAINT "Card_one_source_check" CHECK (
  ("lessonSlug" IS NOT NULL AND "videoId" IS NULL) OR
  ("lessonSlug" IS NULL AND "videoId" IS NOT NULL AND "videoId" ~ '^[A-Za-z0-9_-]{11}$')
);
CREATE UNIQUE INDEX "Card_videoId_termKey_sentence_key" ON "Card"("videoId", "termKey", "sentence");
