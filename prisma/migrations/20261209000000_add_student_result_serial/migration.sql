ALTER TABLE "Student" ADD COLUMN "resultSerial" TEXT;

UPDATE "Student"
SET "resultSerial" = 'S-' || upper(substr(replace("id", '-', ''), 1, 16));

ALTER TABLE "Student" ALTER COLUMN "resultSerial" SET NOT NULL;
CREATE UNIQUE INDEX "Student_resultSerial_key" ON "Student"("resultSerial");
