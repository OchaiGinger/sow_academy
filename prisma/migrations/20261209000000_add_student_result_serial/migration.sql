ALTER TABLE "Student" ADD COLUMN "resultSerial" TEXT;

UPDATE "Student"
SET "resultSerial" = 'S-' || upper(replace("id", '-', ''));

ALTER TABLE "Student" ALTER COLUMN "resultSerial" SET NOT NULL;
CREATE UNIQUE INDEX "Student_resultSerial_key" ON "Student"("resultSerial");
