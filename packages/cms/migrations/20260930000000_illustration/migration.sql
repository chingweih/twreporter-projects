-- CreateTable
CREATE TABLE "Illustration" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "slug" TEXT NOT NULL DEFAULT '',
    "story" TEXT,
    "hd" TEXT NOT NULL DEFAULT '',
    "desktop" TEXT NOT NULL DEFAULT '',
    "tablet" TEXT NOT NULL DEFAULT '',
    "mobile" TEXT NOT NULL DEFAULT '',
    "draft" JSONB DEFAULT '{}',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Illustration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Illustration_story_idx" ON "Illustration"("story");

-- AddForeignKey
ALTER TABLE "Illustration" ADD CONSTRAINT "Illustration_story_fkey" FOREIGN KEY ("story") REFERENCES "Story"("id") ON DELETE SET NULL ON UPDATE CASCADE;
