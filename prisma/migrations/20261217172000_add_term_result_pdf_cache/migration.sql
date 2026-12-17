CREATE TABLE "TermResultPdfCache" (
    "cacheKey" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "studentId" TEXT,
    "fileName" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TermResultPdfCache_pkey" PRIMARY KEY ("cacheKey")
);

CREATE INDEX "TermResultPdfCache_termId_idx" ON "TermResultPdfCache"("termId");
CREATE INDEX "TermResultPdfCache_studentId_idx" ON "TermResultPdfCache"("studentId");

ALTER TABLE "TermResultPdfCache"
ADD CONSTRAINT "TermResultPdfCache_termId_fkey"
FOREIGN KEY ("termId") REFERENCES "Term"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TermResultPdfCache"
ADD CONSTRAINT "TermResultPdfCache_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "Student"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
