import { db } from "@/lib/prisma";

export const ID_CARD_STUDENT_PAGE_SIZE = 100;

export async function getStudentByUserId(userId: string) {
  return db.student.findUnique({
    where: { userId },
    select: {
      id: true,
      admissionNo: true,
      resultSerial: true,
      classId: true,
      photo: true,
      user: { select: { name: true, email: true } },
      class: { select: { name: true, level: true, arm: true } },
    },
  });
}

export async function getStudentDashboardData(studentId: string, classId: string) {
  const [activeTerm, registeredSubjects] = await Promise.all([
    db.term.findFirst({
      where: { isCurrent: true },
      select: {
        id: true,
        name: true,
        nextTermDate: true,
        session: { select: { name: true } },
        cardPassword: {
          where: { classId },
          select: { password: true },
        },
      },
    }),
    db.classSubject.count({
      where: {
        classId,
        OR: [
          { isElective: false },
          { studentEnrollments: { some: { studentId } } },
        ],
      },
    }),
  ]);

  return { activeTerm, registeredSubjects };
}

export async function getIdCardStudentCount() {
  return db.student.count();
}

export async function getIdCardStudentPage(page: number) {
  return db.student.findMany({
    skip: page * ID_CARD_STUDENT_PAGE_SIZE,
    take: ID_CARD_STUDENT_PAGE_SIZE,
    select: {
      id: true,
      admissionNo: true,
      photo: true,
      user: { select: { name: true, email: true } },
      class: { select: { name: true, level: true, arm: true } },
    },
    orderBy: { admissionNo: "asc" },
  });
}

export async function getSchoolBranding() {
  return db.school.findFirst({
    select: { name: true, email: true, logoUrl: true },
  });
}
