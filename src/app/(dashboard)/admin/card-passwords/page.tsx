import { db } from "@/lib/prisma";
import { PasswordRow } from "./_components/password-row";
import { ResultAccessCards } from "./_components/result-access-cards";
import { generateStudentResultCode } from "@/lib/result-access";
import { DownloadFinalResultsButton } from "./_components/download-final-results-button";

type ClassWithPassword = {
  id: string;
  name: string;
  termCardPasswords: Array<{ password: string }>;
};

export default async function AdminCardPasswordsPage() {
  const activeTerm = await db.term.findFirst({ where: { isCurrent: true } });

  if (!activeTerm) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4">Exam Passwords</h1>
        <p className="text-muted-foreground">No active term is configured.</p>
      </div>
    );
  }

  const classes: ClassWithPassword[] = await db.class.findMany({
    include: {
      termCardPasswords: {
        where: { termId: activeTerm?.id },
      },
    },
  });

  const students = await db.student.findMany({
    where: { class: { termCardPasswords: { some: { termId: activeTerm.id } } } },
    include: {
      user: { select: { name: true } },
      class: { select: { name: true } },
    },
    orderBy: { admissionNo: "asc" },
  });
  const resultCards = await Promise.all(students.map(async (student) => {
    const classPassword = await db.termCardPassword.findUnique({
      where: { termId_classId: { termId: activeTerm.id, classId: student.classId } },
      select: { password: true },
    });
    return {
      id: student.id,
      name: student.user.name,
      admissionNo: student.admissionNo,
      serial: student.resultSerial,
      className: student.class.name,
      code: classPassword
        ? generateStudentResultCode(classPassword.password, activeTerm.id, student.resultSerial)
        : "",
    };
  }));

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">
        Exam Passwords - {activeTerm?.name} Term
      </h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Each student enters their permanent serial number followed immediately
        by this class password to unlock their result.
      </p>
      <div className="mb-6">
        <DownloadFinalResultsButton
          termId={activeTerm.id}
          students={students.map((s) => ({
            id: s.id,
            name: s.user.name,
            admissionNo: s.admissionNo,
          }))}
        />
        <p className="mt-2 text-xs text-muted-foreground">
            Generates and saves an individual result PDF for every approved
            and stamped student to R2.
          </p>
      </div>
      <div className="border rounded-lg">
        <table className="w-full text-left">
          <thead className="bg-muted">
            <tr>
              <th className="p-3">Class Name</th>
              <th className="p-3">Result Password</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((cls) => (
              <PasswordRow
                key={cls.id}
                classId={cls.id}
                className={cls.name}
                termId={activeTerm.id}
                initialPassword={cls.termCardPasswords[0]?.password || ""}
              />
            ))}
          </tbody>
        </table>
      </div>
      <ResultAccessCards termLabel={`${activeTerm.name} Term`} students={resultCards} />
    </div>
  );
}
