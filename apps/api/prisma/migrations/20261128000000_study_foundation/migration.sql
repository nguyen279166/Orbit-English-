CREATE TYPE "Track" AS ENUM ('listen', 'speak', 'write');

CREATE TABLE "StudyCompletion" (
  "studyDate" DATE NOT NULL,
  "track" "Track" NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudyCompletion_pkey" PRIMARY KEY ("studyDate", "track")
);

CREATE TABLE "Lesson" (
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "transcript" TEXT NOT NULL,
  CONSTRAINT "Lesson_pkey" PRIMARY KEY ("slug")
);
