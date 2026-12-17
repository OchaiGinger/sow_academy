"use server";

import { db } from "@/lib/prisma";
import { computeGrade } from "@/utils/score-utils";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { ScoreInputSchema, type ScoreInput } from "@/lib/zodSchemas";
import { invalidateTermResultPdfs } from "@/lib/result-pdf-r2";

const ScoreBatchInputSchema = ScoreInputSchema.array().min(1);

export async function getStudentsWithScores(classSubjectId: string) {
  if (!classSubjectId) return null;

  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return null;
    // Single query — join everything in one shot instead of 3 round trips
    const [classSubject, currentTerm] = await Promise.all([
      db.classSubject.findUnique({
        where: { id: classSubjectId },
        select: {
          id: true,
          classId: true,
          isElective: true,
          // Only select what the UI actually renders
          class: { select: { id: true, name: true } },
          subject: { select: { id: true, name: true } },
          teacher: {
            select: { id: true, user: { select: { name: true } } },
          },
        },
      }),
      db.term.findFirst({
        where: { isCurrent: true },
        select: {
          id: true,
          name: true,
          session: { select: { id: true, name: true } },
        },
      }),
    ]);

    if (!classSubject || !currentTerm) return null;

    if (session.user.role === "TEACHER" || session.user.role === "PRINCIPAL") {
      const teacher = await db.teacher.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!teacher || classSubject.teacher?.id !== teacher.id) return null;
    } else if (session.user.role !== "ADMIN") {
      return null;
    }

    // Fetch students + their scores for this subject/term in one query
    const students = await db.student.findMany({
      where: {
        classId: classSubject.classId,
        ...(classSubject.isElective
          ? { electiveSubjects: { some: { classSubjectId: classSubject.id } } }
          : {}),
      },
      select: {
        id: true,
        admissionNo: true,
        user: { select: { name: true } },
        scores: {
          where: {
            classSubjectId: classSubject.id,
            termId: currentTerm.id,
          },
          select: {
            assignment1: true,
            assignment2: true,
            test1: true,
            test2: true,
            test3: true,
            exam: true,
            total: true,
            grade: true,
            remark: true,
          },
        },
      },
      orderBy: { user: { name: "asc" } },
    });

    return { classSubject, currentTerm, students };
  } catch (error) {
    console.error("getStudentsWithScores error:", error);
    return null;
  }
}

export async function upsertScore(input: ScoreInput) {
  await upsertScores([input]);
}

export async function upsertScores(rawInputs: unknown) {
  const parsed = ScoreBatchInputSchema.safeParse(rawInputs);
  if (!parsed.success) throw new Error("Invalid score data");

  const inputs = parsed.data;
  const { classSubjectId, termId } = inputs[0];
  if (
    inputs.some(
      (input) =>
        input.classSubjectId !== classSubjectId || input.termId !== termId,
    )
  ) {
    throw new Error("A score batch must use one class subject and term.");
  }

  const studentIds = inputs.map((input) => input.studentId);
  if (new Set(studentIds).size !== studentIds.length) {
    throw new Error("A student can only appear once in a score batch.");
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const isAdmin = session.user.role === "ADMIN";
  if (
    !isAdmin &&
    session.user.role !== "TEACHER" &&
    session.user.role !== "PRINCIPAL"
  ) {
    throw new Error("Unauthorized");
  }

  const classSubject = await db.classSubject.findUnique({
    where: { id: classSubjectId },
    select: { id: true, classId: true, teacherId: true, isElective: true },
  });
  if (!classSubject) throw new Error("Class subject not found.");

  const [students, teacher] = await Promise.all([
    db.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, classId: true },
    }),
    !isAdmin
      ? db.teacher.findUnique({
          where: { userId: session.user.id },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);
  if (
    students.length !== studentIds.length ||
    students.some((student) => student.classId !== classSubject.classId)
  ) {
    throw new Error("Every student must belong to this class subject.");
  }

  if (classSubject.isElective) {
    const enrollments = await db.studentClassSubject.findMany({
      where: {
        classSubjectId: classSubject.id,
        studentId: { in: studentIds },
      },
      select: { studentId: true },
    });
    if (enrollments.length !== studentIds.length) {
      throw new Error("Every student must be enrolled in this elective.");
    }
  }

  if (!isAdmin) {
    if (!teacher || classSubject.teacherId !== teacher.id) {
      throw new Error("You are not assigned to this subject.");
    }
  }

  const scoreFields = [
    "assignment1",
    "assignment2",
    "test1",
    "test2",
    "test3",
    "exam",
  ] as const;
  const previousScores = await db.score.findMany({
    where: {
      studentId: { in: studentIds },
      classSubjectId,
      termId,
    },
    select: {
      studentId: true,
      assignment1: true,
      assignment2: true,
      test1: true,
      test2: true,
      test3: true,
      exam: true,
    },
  });
  const previousByStudent = new Map(
    previousScores.map((score) => [score.studentId, score]),
  );
  const changedStudentIds = inputs
    .filter((input) => {
      const previous = previousByStudent.get(input.studentId);
      return scoreFields.some(
        (field) => input[field] !== (previous?.[field] ?? 0),
      );
    })
    .map((input) => input.studentId);

  if (!isAdmin) {
    const openWindows = await db.scoreWindow.findMany({
      where: { termId, isOpen: true },
      select: { component: true },
    });

    const openComponents = new Set(openWindows.map((window) => window.component));
    const components = [
      ["ASSIGNMENT1", "assignment1"],
      ["ASSIGNMENT2", "assignment2"],
      ["TEST1", "test1"],
      ["TEST2", "test2"],
      ["TEST3", "test3"],
      ["EXAM", "exam"],
    ] as const;

    for (const input of inputs) {
      const previousScore = previousByStudent.get(input.studentId);
      for (const [component, field] of components) {
        if (
          !openComponents.has(component) &&
          input[field] !== (previousScore?.[field] ?? 0)
        ) {
          throw new Error(`${component.replace(/\d/, " $&")} score entry is closed.`);
        }
      }
    }
  }

  await db.$transaction(async (tx) => {
    await Promise.all(inputs.map((input) => {
      const total =
        input.assignment1 +
        input.assignment2 +
        input.test1 +
        input.test2 +
        input.test3 +
        input.exam;
      const { grade, remark } = computeGrade(total);
      const scoreData = {
        assignment1: input.assignment1,
        assignment2: input.assignment2,
        test1: input.test1,
        test2: input.test2,
        test3: input.test3,
        exam: input.exam,
        total,
        grade,
        remark,
      };

      return tx.score.upsert({
        where: {
          studentId_classSubjectId_termId: {
            studentId: input.studentId,
            classSubjectId: input.classSubjectId,
            termId: input.termId,
          },
        },
        update: scoreData,
        create: {
          studentId: input.studentId,
          classSubjectId: input.classSubjectId,
          termId: input.termId,
          ...scoreData,
        },
        select: { id: true },
      });
    }));

    if (changedStudentIds.length > 0) {
      await tx.termResult.updateMany({
        where: {
          termId,
          studentId: { in: changedStudentIds },
          OR: [{ isApproved: true }, { isStamped: true }],
        },
        data: {
          isApproved: false,
          approvedBy: null,
          signatureData: null,
          isStamped: false,
          stampedBy: null,
          stampedAt: null,
          schoolSealUrl: null,
        },
      });
      await invalidateTermResultPdfs(termId);
    }
  });

  // Revalidate so router.refresh() gets fresh data immediately
  revalidatePath(`/teacher/scores/${classSubjectId}`);
  if (changedStudentIds.length > 0) {
    revalidatePath("/form-master/results");
    revalidatePath("/principal/stamping");
    revalidatePath("/student");
    revalidatePath("/student/results");
  }
}
