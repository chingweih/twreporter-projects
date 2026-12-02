-- DropIndex
DROP INDEX "Illustration_story_slug_key";

-- AlterTable
ALTER TABLE "Illustration" DROP COLUMN "slug";

-- CreateIndex
CREATE INDEX "Illustration_story_idx" ON "Illustration"("story");
