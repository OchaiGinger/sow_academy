import { PageHeader } from "@/components/shared/page-header";
import { StatsCard } from "@/components/shared/stats-card";
import { db } from "@/lib/prisma";
import { requirePageRole } from "@/lib/server-access";

type StudentStatus = {
  id: string;
  name: string;
  admissionNo: string;
  className: string;
  status: string;
};

function StudentStatusList({
  title,
  description,
  students,
  emptyMessage,
}: {
  title: string;
  description: string;
  students: StudentStatus[];
  emptyMessage: string;
}) {
  const preview = students.slice(0, 8);

  return (
    <section className="rounded-sm border border-border-subtle bg-bg-surface">
      <div className="border-b border-border-subtle p-5">
        <h2 className="text-sm font-bold text-text-primary">{title}</h2>
        <p className="mt-1 text-xs text-text-tertiary">{description}</p>
      </div>
      {preview.length === 0 ? (
        <p className="p-5 text-sm text-text-tertiary">{emptyMessage}</p>
      ) : (
        <div className="divide-y divide-border-subtle">
          {preview.map((student) => (
            <div
              key={student.id}
              className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text-primary">
                  {student.name}
                </p>
                <p className="text-xs text-text-tertiary">
                  {student.admissionNo} · {student.className}
                </p>
              </div>
              <span className="text-xs text-warning">{student.status}</span>
            </div>
          ))}
        </div>
      )}
      {students.length > preview.length && (
        <p className="border-t border-border-subtle px-5 py-3 text-xs text-text-tertiary">
          Showing {preview.length} of {students.length} students
        </p>
      )}
    </section>
  );
}

export default async function AdminStatisticsPage() {
  await requirePageRole(["ADMIN"]);

  const currentTerm = await db.term.findFirst({
    where: { isCurrent: true },
    select: {
      id: true,
      name: true,
      session: { select: { name: true } },
    },
  });

  if (!currentTerm) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Statistics"
          description="School-wide result progress and completion overview."
        />
        <div className="rounded-sm border border-border-subtle bg-bg-surface p-6 text-sm text-text-secondary">
          No active term is configured. Set a current term to view result
          statistics.
        </div>
      </div>
    );
  }

  const [classes, students] = await Promise.all([
    db.class.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.student.findMany({
      select: {
        id: true,
        admissionNo: true,
        user: { select: { name: true } },
        class: { select: { id: true, name: true } },
        termResults: {
          where: { termId: currentTerm.id },
          select: { isApproved: true, isStamped: true },
        },
      },
      orderBy: [{ class: { name: "asc" } }, { admissionNo: "asc" }],
    }),
  ]);

  const classStats = new Map(
    classes.map((cls) => [
      cls.id,
      {
        ...cls,
        total: 0,
        notPrepared: 0,
        awaitingFormTeacher: 0,
        awaitingPrincipal: 0,
        finalized: 0,
      },
    ]),
  );
  const notPrepared: StudentStatus[] = [];
  const awaitingFormTeacher: StudentStatus[] = [];
  const awaitingPrincipal: StudentStatus[] = [];
  let finalizedResults = 0;

  for (const student of students) {
    const result = student.termResults[0];
    const classStat = classStats.get(student.class.id);
    if (classStat) classStat.total += 1;
    const studentStatus = {
      id: student.id,
      name: student.user.name,
      admissionNo: student.admissionNo,
      className: student.class.name,
    };

    if (!result) {
      if (classStat) classStat.notPrepared += 1;
      notPrepared.push({
        ...studentStatus,
        status: "Result not prepared",
      });
      continue;
    }

    if (!result.isApproved) {
      if (classStat) classStat.awaitingFormTeacher += 1;
      awaitingFormTeacher.push({
        ...studentStatus,
        status: "Awaiting signature",
      });
      continue;
    }

    if (!result.isStamped) {
      if (classStat) classStat.awaitingPrincipal += 1;
      awaitingPrincipal.push({
        ...studentStatus,
        status: "Awaiting stamp",
      });
      continue;
    }

    finalizedResults += 1;
    if (classStat) classStat.finalized += 1;
  }

  const classRows = [...classStats.values()].filter((cls) => cls.total > 0);
  const totalStudents = students.length;
  const resultProgress =
    totalStudents > 0
      ? Math.round((finalizedResults / totalStudents) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statistics"
        description={`Result workflow overview · ${currentTerm.name} Term, ${currentTerm.session.name}`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatsCard label="Total Students" value={totalStudents} />
        <StatsCard
          label="Results Not Prepared"
          value={notPrepared.length}
        />
        <StatsCard
          label="Awaiting Form Teacher"
          value={awaitingFormTeacher.length}
        />
        <StatsCard
          label="Awaiting Principal"
          value={awaitingPrincipal.length}
        />
        <StatsCard label="Fully Finalized" value={finalizedResults} accent />
      </div>

      <section className="rounded-sm border border-border-subtle bg-bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-text-primary">
              Result completion by class
            </h2>
            <p className="mt-1 text-xs text-text-tertiary">
              Form teacher signature → principal stamp → finalized
            </p>
          </div>
          <span className="text-sm font-bold tabular-nums text-text-primary">
            {resultProgress}% complete
          </span>
        </div>

        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-text-secondary">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-text-tertiary" />
            Not prepared
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-warning" />
            Awaiting form teacher
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
            Awaiting principal
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-success" />
            Finalized
          </span>
        </div>

        {classRows.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-tertiary">
            No students are registered.
          </p>
        ) : (
          <div className="space-y-4">
            {classRows.map((cls) => (
              <div key={cls.id} className="grid gap-2 sm:grid-cols-[10rem_1fr_5rem] sm:items-center">
                <div className="flex justify-between gap-3 sm:block">
                  <p className="truncate text-sm font-medium text-text-primary">
                    {cls.name}
                  </p>
                  <p className="text-xs tabular-nums text-text-tertiary">
                    {cls.total} students
                  </p>
                </div>
                <div
                  role="img"
                  aria-label={`${cls.name}: ${cls.notPrepared} results not prepared, ${cls.awaitingFormTeacher} awaiting form teacher, ${cls.awaitingPrincipal} awaiting principal, ${cls.finalized} finalized`}
                  className="flex h-3 overflow-hidden rounded-full bg-bg-elevated"
                >
                  <span
                    className="bg-text-tertiary"
                    style={{
                      width: `${(cls.notPrepared / cls.total) * 100}%`,
                    }}
                  />
                  <span
                    className="bg-warning"
                    style={{
                      width: `${(cls.awaitingFormTeacher / cls.total) * 100}%`,
                    }}
                  />
                  <span
                    className="bg-primary"
                    style={{
                      width: `${(cls.awaitingPrincipal / cls.total) * 100}%`,
                    }}
                  />
                  <span
                    className="bg-success"
                    style={{
                      width: `${(cls.finalized / cls.total) * 100}%`,
                    }}
                  />
                </div>
                <p className="text-xs tabular-nums text-text-secondary sm:text-right">
                  {cls.finalized}/{cls.total}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <StudentStatusList
          title="Results not prepared"
          description="Students without a result record for the active term."
          students={notPrepared}
          emptyMessage="Every student has a result record."
        />
        <StudentStatusList
          title="Students awaiting form teacher"
          description="Prepared results waiting for a form teacher signature."
          students={awaitingFormTeacher}
          emptyMessage="No prepared results are waiting for a signature."
        />
        <StudentStatusList
          title="Students awaiting principal"
          description="Results signed by the form teacher and waiting for the principal’s stamp."
          students={awaitingPrincipal}
          emptyMessage="No signed results are waiting for a principal stamp."
        />
      </div>
    </div>
  );
}
