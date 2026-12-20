-- CreateEnum
CREATE TYPE "DeckMode" AS ENUM ('FLASHCARDS', 'QUIZ');

-- AlterTable
ALTER TABLE "Deck" ADD COLUMN     "defaultMode" "DeckMode" NOT NULL DEFAULT 'FLASHCARDS',
ADD COLUMN     "defaultTimeLimitSeconds" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "Flashcard" ADD COLUMN     "distractors" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "timeLimitSeconds" INTEGER;
