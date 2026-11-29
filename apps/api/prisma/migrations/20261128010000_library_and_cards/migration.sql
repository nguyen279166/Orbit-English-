ALTER TABLE "Lesson" ADD COLUMN "level" TEXT NOT NULL DEFAULT 'B1', ADD COLUMN "topic" TEXT NOT NULL DEFAULT '', ADD COLUMN "question" TEXT NOT NULL DEFAULT '', ADD COLUMN "answer" TEXT NOT NULL DEFAULT '';

CREATE TABLE "Card" (
  "id" UUID NOT NULL PRIMARY KEY,
  "lessonSlug" TEXT NOT NULL REFERENCES "Lesson"("slug") ON DELETE RESTRICT ON UPDATE CASCADE,
  "term" TEXT NOT NULL,
  "termKey" TEXT NOT NULL,
  "meaning" TEXT NOT NULL,
  "sentence" TEXT NOT NULL,
  "dueAt" TIMESTAMPTZ(3) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 0,
  "intervalMinutes" INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX "Card_lessonSlug_termKey_sentence_key" ON "Card"("lessonSlug", "termKey", "sentence");
CREATE INDEX "Card_dueAt_id_idx" ON "Card"("dueAt", "id");

CREATE TABLE "CardReview" (
  "id" UUID NOT NULL PRIMARY KEY,
  "cardId" UUID NOT NULL REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "grade" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "dueAt" TIMESTAMPTZ(3) NOT NULL,
  "reviewedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "CardReview_cardId_version_key" ON "CardReview"("cardId", "version");
