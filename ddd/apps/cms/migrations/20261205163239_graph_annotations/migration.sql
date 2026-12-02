-- CreateTable
CREATE TABLE "GraphAnnotation" (
    "id" TEXT NOT NULL,
    "graph" TEXT,
    "marks" JSONB DEFAULT '{"elements":[],"regions":[],"strokes":[]}',
    "viewportWidth" INTEGER NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "GraphAnnotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GraphAnnotationComment" (
    "id" TEXT NOT NULL,
    "annotation" TEXT,
    "author" TEXT,
    "body" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "GraphAnnotationComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GraphAnnotation_graph_idx" ON "GraphAnnotation"("graph");

-- CreateIndex
CREATE INDEX "GraphAnnotation_resolvedBy_idx" ON "GraphAnnotation"("resolvedBy");

-- CreateIndex
CREATE INDEX "GraphAnnotationComment_annotation_idx" ON "GraphAnnotationComment"("annotation");

-- CreateIndex
CREATE INDEX "GraphAnnotationComment_author_idx" ON "GraphAnnotationComment"("author");

-- AddForeignKey
ALTER TABLE "GraphAnnotation" ADD CONSTRAINT "GraphAnnotation_graph_fkey" FOREIGN KEY ("graph") REFERENCES "Graph"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphAnnotation" ADD CONSTRAINT "GraphAnnotation_resolvedBy_fkey" FOREIGN KEY ("resolvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphAnnotationComment" ADD CONSTRAINT "GraphAnnotationComment_annotation_fkey" FOREIGN KEY ("annotation") REFERENCES "GraphAnnotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphAnnotationComment" ADD CONSTRAINT "GraphAnnotationComment_author_fkey" FOREIGN KEY ("author") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
