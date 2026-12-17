import "dotenv/config";

import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config({ path: "scripts/.env.restore" });

const sourceUrl =
  process.env.RESTORE_SOURCE_DATABASE_URL ?? process.env.DATABASE_URL;
const targetUrl = process.env.RESTORE_TARGET_DATABASE_URL;
const sourceTeacherEmail =
  process.env.RESTORE_SOURCE_TEACHER_EMAIL ?? process.env.RESTORE_TEACHER_EMAIL;
const targetTeacherEmail =
  process.env.RESTORE_TARGET_TEACHER_EMAIL ?? process.env.RESTORE_TEACHER_EMAIL;

type SourceScore = {
  admissionNo: string;
  className: string;
  subjectName: string;
  termName: string;
  sessionName: string;
  assignment1: number;
  assignment2: number;
  test1: number;
  test2: number;
  test3: number;
  exam: number;
  total: number | null;
  grade: string | null;
  remark: string | null;
  position: number | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type TargetScore = {
  studentId: string;
  classSubjectId: string;
  termId: string;
  assignment1: number;
  assignment2: number;
  test1: number;
  test2: number;
  test3: number;
  exam: number;
  total: number | null;
  grade: string | null;
  remark: string | null;
  position: number | null;
};

type MappedScore = SourceScore & {
  studentId: string;
  classSubjectId: string;
  termId: string;
};

function assertConnections() {
  if (
    !sourceUrl ||
    !targetUrl ||
    !sourceTeacherEmail ||
    !targetTeacherEmail
  ) {
    throw new Error(
      "Set source and target database URLs and teacher emails in scripts/.env.restore.",
    );
  }

  const source = new URL(sourceUrl);
  const target = new URL(targetUrl);
  if (!source.hostname.endsWith("neon.tech")) {
    throw new Error("The source connection must point to the old Neon database.");
  }
  if (
    source.hostname === target.hostname &&
    source.pathname === target.pathname
  ) {
    throw new Error("Source and target must be different databases.");
  }
}

function compositeKey(...parts: string[]) {
  return JSON.stringify(parts);
}

function scoresMatch(source: SourceScore, target: TargetScore) {
  const fields = [
    "assignment1",
    "assignment2",
    "test1",
    "test2",
    "test3",
    "exam",
    "total",
    "grade",
    "remark",
    "position",
  ] as const;

  return fields.every((field) => {
    const sourceValue = source[field];
    const targetValue = target[field];
    if (sourceValue == null || targetValue == null) {
      return sourceValue === targetValue;
    }
    if (typeof sourceValue === "number" && typeof targetValue === "number") {
      return Math.abs(sourceValue - targetValue) < 0.000001;
    }
    return sourceValue === targetValue;
  });
}

async function main() {
  assertConnections();

  const sourceSql = neon(sourceUrl!);
  const target = new Pool({ connectionString: targetUrl, max: 1 });

  try {
    const targetTeachers = await target.query<{ id: string }>(
      `SELECT t."id"
       FROM "Teacher" t
       JOIN "User" u ON u."id" = t."userId"
       WHERE lower(u."email") = lower($1)`,
      [targetTeacherEmail],
    );
    if (targetTeachers.rowCount !== 1) {
      throw new Error(
        "Expected exactly one matching teacher profile in the target database.",
      );
    }

    const targetTeacherId = targetTeachers.rows[0].id;

    const targetAssignments = await target.query<{
      id: string;
      className: string;
      subjectName: string;
    }>(
      `SELECT cs."id", c."name" AS "className",
              sub."name" AS "subjectName"
       FROM "ClassSubject" cs
       JOIN "Class" c ON c."id" = cs."classId"
       JOIN "Subject" sub ON sub."id" = cs."subjectId"
       WHERE cs."teacherId" = $1`,
      [targetTeacherId],
    );
    if (targetAssignments.rows.length === 0) {
      throw new Error(
        "No assigned class-subjects were found for this teacher in the target database.",
      );
    }

    const targetScoreSummary = await target.query<{
      className: string;
      subjectName: string;
      scoreCount: number;
    }>(
      `SELECT c."name" AS "className", sub."name" AS "subjectName",
              COUNT(score."id")::int AS "scoreCount"
       FROM "ClassSubject" cs
       JOIN "Class" c ON c."id" = cs."classId"
       JOIN "Subject" sub ON sub."id" = cs."subjectId"
       LEFT JOIN "Score" score ON score."classSubjectId" = cs."id"
       WHERE cs."teacherId" = $1
       GROUP BY cs."id", c."name", sub."name"
       ORDER BY c."name", sub."name"`,
      [targetTeacherId],
    );

    const sourceTeachers = await sourceSql`
      SELECT t."id" AS "teacherId"
      FROM "Teacher" t
      JOIN "User" u ON u."id" = t."userId"
      WHERE lower(u."email") = lower(${sourceTeacherEmail})
    `;
    if (sourceTeachers.length !== 1) {
      throw new Error(
        "Expected exactly one matching teacher profile in the source database.",
      );
    }
    const sourceTeacherId = (sourceTeachers[0] as { teacherId: string })
      .teacherId;

    const sourceAssignments = (await sourceSql`
      SELECT c."name" AS "className", sub."name" AS "subjectName"
      FROM "ClassSubject" cs
      JOIN "Class" c ON c."id" = cs."classId"
      JOIN "Subject" sub ON sub."id" = cs."subjectId"
      WHERE cs."teacherId" = ${sourceTeacherId}
    `) as { className: string; subjectName: string }[];

    const sourceScores = (await sourceSql`
      SELECT
        st."admissionNo",
        c."name" AS "className",
        sub."name" AS "subjectName",
        term."name"::text AS "termName",
        session."name" AS "sessionName",
        score."assignment1",
        score."assignment2",
        score."test1",
        score."test2",
        score."test3",
        score."exam",
        score."total",
        score."grade",
        score."remark",
        score."position",
        score."createdAt",
        score."updatedAt"
      FROM "Score" score
      JOIN "ClassSubject" cs ON cs."id" = score."classSubjectId"
      JOIN "Student" st ON st."id" = score."studentId"
      JOIN "Class" c ON c."id" = cs."classId"
      JOIN "Subject" sub ON sub."id" = cs."subjectId"
      JOIN "Term" term ON term."id" = score."termId"
      JOIN "AcademicSession" session ON session."id" = term."sessionId"
      WHERE (c."name", sub."name") IN (
        SELECT assigned."className", assigned."subjectName"
        FROM unnest(
          ${sourceAssignments.map(({ className }) => className)}::text[],
          ${sourceAssignments.map(({ subjectName }) => subjectName)}::text[]
        ) AS assigned("className", "subjectName")
      )
    `) as SourceScore[];

    const sourceSummary = new Map<
      string,
      {
        className: string;
        subjectName: string;
        termName: string;
        sessionName: string;
        count: number;
      }
    >();
    for (const score of sourceScores) {
      const key = compositeKey(
        score.className,
        score.subjectName,
        score.termName,
        score.sessionName,
      );
      const group = sourceSummary.get(key);
      if (group) {
        group.count++;
      } else {
        sourceSummary.set(key, {
          className: score.className,
          subjectName: score.subjectName,
          termName: score.termName,
          sessionName: score.sessionName,
          count: 1,
        });
      }
    }

    const admissionNumbers = [...new Set(sourceScores.map((score) => score.admissionNo))];

    const [targetStudents, targetTerms] = await Promise.all([
      target.query<{ id: string; admissionNo: string }>(
        `SELECT "id", "admissionNo"
         FROM "Student"
         WHERE "admissionNo" = ANY($1::text[])`,
        [admissionNumbers],
      ),
      target.query<{ id: string; termName: string; sessionName: string }>(
        `SELECT term."id", term."name"::text AS "termName",
                session."name" AS "sessionName"
         FROM "Term" term
         JOIN "AcademicSession" session ON session."id" = term."sessionId"`,
      ),
    ]);

    const studentIds = new Map(
      targetStudents.rows.map((student) => [student.admissionNo, student.id]),
    );
    const classSubjectIds = new Map(
      targetAssignments.rows.map((classSubject) => [
        compositeKey(classSubject.className, classSubject.subjectName),
        classSubject,
      ]),
    );
    const termIds = new Map(
      targetTerms.rows.map((term) => [
        compositeKey(term.termName, term.sessionName),
        term.id,
      ]),
    );

    const mapped: MappedScore[] = [];
    let unmapped = 0;
    for (const score of sourceScores) {
      const studentId = studentIds.get(score.admissionNo);
      const classSubject = classSubjectIds.get(
        compositeKey(score.className, score.subjectName),
      );
      const termId = termIds.get(
        compositeKey(score.termName, score.sessionName),
      );

      if (
        !studentId ||
        !classSubject ||
        !termId
      ) {
        unmapped++;
        continue;
      }

      mapped.push({
        ...score,
        studentId,
        classSubjectId: classSubject.id,
        termId,
      });
    }

    const existingScores =
      mapped.length > 0
        ? await target.query<TargetScore>(
            `SELECT "studentId", "classSubjectId", "termId",
                    "assignment1", "assignment2", "test1", "test2", "test3",
                    "exam", "total", "grade", "remark", "position"
             FROM "Score"
             WHERE "studentId" = ANY($1::text[])
               AND "classSubjectId" = ANY($2::text[])
               AND "termId" = ANY($3::text[])`,
            [
              [...new Set(mapped.map((score) => score.studentId))],
              [...new Set(mapped.map((score) => score.classSubjectId))],
              [...new Set(mapped.map((score) => score.termId))],
            ],
          )
        : { rows: [] as TargetScore[] };

    const existingByKey = new Map(
      existingScores.rows.map((score) => [
        compositeKey(score.studentId, score.classSubjectId, score.termId),
        score,
      ]),
    );
    const toInsert: MappedScore[] = [];
    let alreadyPresent = 0;
    let conflicts = 0;

    for (const score of mapped) {
      const existing = existingByKey.get(
        compositeKey(score.studentId, score.classSubjectId, score.termId),
      );
      if (!existing) {
        toInsert.push(score);
      } else {
        alreadyPresent++;
        if (!scoresMatch(score, existing)) conflicts++;
      }
    }

    console.log(
      JSON.stringify({
        mode: process.argv.includes("--apply") ? "apply" : "dry-run",
        targetScoreSummary: targetScoreSummary.rows,
        sourceAssignments: sourceAssignments.length,
        sourceScores: sourceScores.length,
        sourceSummary: [...sourceSummary.values()],
        mappedScores: mapped.length,
        missingTargetScores: toInsert.length,
        alreadyPresent,
        existingValueConflicts: conflicts,
        unmappedScores: unmapped,
      }),
    );

    if (unmapped > 0) {
      throw new Error("Some source scores did not map safely; no rows were written.");
    }
    if (!process.argv.includes("--apply") || toInsert.length === 0) return;

    await target.query("BEGIN");
    try {
      let inserted = 0;
      for (const score of toInsert) {
        const result = await target.query(
          `INSERT INTO "Score" (
            "id", "studentId", "classSubjectId", "termId",
            "assignment1", "assignment2", "test1", "test2", "test3", "exam",
            "total", "grade", "remark", "position", "createdAt", "updatedAt"
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
          )
          ON CONFLICT ("studentId", "classSubjectId", "termId") DO NOTHING
          RETURNING "id"`,
          [
            crypto.randomUUID(),
            score.studentId,
            score.classSubjectId,
            score.termId,
            score.assignment1,
            score.assignment2,
            score.test1,
            score.test2,
            score.test3,
            score.exam,
            score.total,
            score.grade,
            score.remark,
            score.position,
            score.createdAt,
            score.updatedAt,
          ],
        );
        inserted += result.rowCount ?? 0;
      }
      await target.query("COMMIT");
      console.log(JSON.stringify({ inserted }));
    } catch (error) {
      await target.query("ROLLBACK");
      throw error;
    }
  } finally {
    await target.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Score recovery failed.",
  );
  process.exitCode = 1;
});
