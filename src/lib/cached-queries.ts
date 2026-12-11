import { unstable_cache } from "next/cache";
import { db } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";

export const ID_CARD_STUDENT_PAGE_SIZE = 100;

export const getCachedStudentByUserId = unstable_cache(
  async (userId: string) => {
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
  },
  ["student-profile-by-user-v1"],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.studentRecords],
  },
);

export const getCachedStudentDashboardData = unstable_cache(
  async (studentId: string, classId: string) => {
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
  },
  ["student-dashboard-data-v1"],
  {
    revalidate: 300,
    tags: [
      CACHE_TAGS.studentRecords,
      CACHE_TAGS.currentTerm,
      CACHE_TAGS.resultAccess,
    ],
  },
);

export const getCachedIdCardStudentCount = unstable_cache(
  async () => db.student.count(),
  ["admin-id-card-student-count-v1"],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.studentRecords],
  },
);

export const getCachedIdCardStudentPage = unstable_cache(
  async (page: number) =>
    db.student.findMany({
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
    }),
  ["admin-id-card-student-page-v1"],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.studentRecords],
  },
);

export const getCachedSchoolBranding = unstable_cache(
  async () =>
    db.school.findFirst({
      select: { name: true, email: true, logoUrl: true },
    }),
  ["school-branding-v1"],
  {
    revalidate: 3600,
    tags: [CACHE_TAGS.schoolBranding],
  },
);
