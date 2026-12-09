CREATE TABLE "StudentSerialSequence" (
    "id" TEXT NOT NULL DEFAULT 'student',
    "nextValue" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "StudentSerialSequence_pkey" PRIMARY KEY ("id")
);
