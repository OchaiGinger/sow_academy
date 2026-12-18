import { db } from "@/lib/prisma";
import type { ResultPdfData } from "@/lib/result-pdf";

export async function getFinalizedResultPdfData(
  termId: string,
  studentId?: string,
): Promise<ResultPdfData> {
  const [school, termResults] = await Promise.all([
    db.school.findFirst({
      select: {
        name: true,
        address: true,
        phone: true,
        website: true,
        motto: true,
        logoUrl: true,
        stampUrl: true,
        principalName: true,
      },
    }),
    db.termResult.findMany({
      where: {
        termId,
        isApproved: true,
        isStamped: true,
        ...(studentId ? { studentId } : {}),
      },
      include: {
        term: { include: { session: true } },
        student: {
          include: {
            user: { select: { name: true } },
            class: {
              include: {
                formMasters: {
                  include: { teacher: { include: { user: { select: { name: true } } } } },
                  take: 1,
                },
                students: {
                  select: { id: true },
                },
              },
            },
            scores: {
              where: { termId },
              include: { classSubject: { include: { subject: true } } },
              orderBy: { classSubject: { subject: { name: "asc" } } },
            },
            assessments: { where: { termId }, take: 1 },
          },
        },
      },
      orderBy: [
        { student: { class: { name: "asc" } } },
        { student: { admissionNo: "asc" } },
      ],
    }),
  ]);

  const term = termResults[0]?.term ?? await db.term.findUnique({
    where: { id: termId },
    include: { session: true },
  });

  return {
    school,
    termLabel: term ? `${term.name} · ${term.session.name}` : "Term",
    results: termResults.map((termResult) => {
      const { student } = termResult;
      const assessment = student.assessments[0];
      const formMaster = student.class?.formMasters?.[0]?.teacher;
      const totalInClass = student.class?.students?.length ?? 0;
      return {
        studentName: student.user.name,
        admissionNo: student.admissionNo,
        className: student.class.name,
        totalInClass,
        sessionName: term?.session?.name ?? "",
        totalScore: termResult.totalScore,
        average: termResult.average,
        rank: termResult.rank,
        attendance: assessment?.daysPresent != null && assessment.totalDays != null
          ? `${assessment.daysPresent}/${assessment.totalDays}`
          : termResult.attendance ?? "",
        punctuality: assessment?.punctuality ?? termResult.punctuality ?? "",
        neatness: assessment?.neatness ?? termResult.neatness ?? "",
        conduct: assessment?.conduct ?? termResult.conduct ?? "",
        remark: assessment?.formMasterRemark ?? termResult.fmRemark ?? "",
        stampedAt: termResult.stampedAt,
        formMasterName: formMaster?.user?.name ?? null,
        formMasterId: formMaster?.id ?? null,
        nextTermDate: term.nextTermDate ? new Date(term.nextTermDate) : null,
        photo: student.photo,
        formMasterSignature: termResult.signatureData,
        subjects: student.scores.map((score) => {
          const caTotal = score.assignment1 + score.assignment2 + score.test1 + score.test2 + score.test3;
          return {
            name: score.classSubject.subject.name,
            assignment1: score.assignment1,
            assignment2: score.assignment2,
            test1: score.test1,
            test2: score.test2,
            test3: score.test3,
            exam: score.exam,
            caTotal,
            total: score.total ?? caTotal + score.exam,
            grade: score.grade ?? "",
          };
        }),
      };
    }),
  };
}
