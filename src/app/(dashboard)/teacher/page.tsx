import { StatsCard } from "@/components/shared/stats-card";
import { db } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/server-access";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { redirect } from "next/navigation";

export default async function TeacherDashboard() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const teacher = await db.teacher.findUnique({
    where: { userId: session.user.id },
    select: {
      user: { select: { name: true, image: true } },
      classSubjects: {
        select: {
          id: true,
          isElective: true,
          class: {
            select: {
              id: true,
              name: true,
              _count: { select: { students: true } },
            },
          },
          subject: { select: { name: true } },
          _count: {
            select: { scores: true, studentEnrollments: true },
          },
        },
      },
    },
  });

  const classStudentCounts = new Map(
    teacher?.classSubjects.map((cs) => [
      cs.class.id,
      cs.class._count.students,
    ]) ?? [],
  );
  const totalStudents = Array.from(classStudentCounts.values()).reduce(
    (total, count) => total + count,
    0,
  );
  const totalPotentialScores =
    teacher?.classSubjects.reduce(
      (total, cs) =>
        total +
        (cs.isElective
          ? cs._count.studentEnrollments
          : cs.class._count.students),
      0,
    ) ?? 0;
  const actualScoresEntered =
    teacher?.classSubjects.reduce((total, cs) => total + cs._count.scores, 0) ??
    0;

  const completionRate =
    totalPotentialScores > 0
      ? Math.round((actualScoresEntered / totalPotentialScores) * 100)
      : 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 rounded-xl border border-border-subtle bg-bg-surface p-4 sm:p-5">
        <Avatar className="h-16 w-16 shrink-0 border-2 border-primary/20 sm:h-20 sm:w-20">
          <AvatarImage src={teacher?.user.image ?? ""} alt={`${teacher?.user.name ?? session?.user.name ?? "Teacher"} profile photo`} />
          <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
            {(teacher?.user.name ?? session?.user.name ?? "T").split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-text-primary sm:text-2xl">
            Welcome back, {teacher?.user.name ?? session?.user.name}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage your classroom scores and student academic tracking.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatsCard
          label="Assigned Subject-Classes"
          value={teacher?.classSubjects.length || 0}
          accent
        />
        <StatsCard label="Total Students" value={totalStudents} />
        <StatsCard
          label="Scores Recorded"
          value={`${completionRate}%`}
          trend={completionRate === 100 ? "up" : "neutral"}
        />
      </div>

      <div className="bg-bg-surface border border-border-subtle rounded-sm">
        <div className="p-4 border-b border-border-subtle flex justify-between items-center">
          <h2 className="text-sm font-bold uppercase tracking-wider">
            My Teaching Schedule
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-elevated text-text-secondary text-[10px] uppercase tracking-widest font-bold">
              <tr>
                <th className="px-6 py-4">Class</th>
                <th className="px-6 py-4">Subject</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Records</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {!teacher && session.user.role === "TEACHER" && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-6 text-center text-sm text-text-secondary"
                  >
                    Your account does not have a linked teacher profile. Ask an
                    admin to link it so your assigned classes and records appear.
                  </td>
                </tr>
              )}
              {teacher && teacher.classSubjects.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-6 text-center text-sm text-text-secondary"
                  >
                    No subject-classes are assigned to this teacher account.
                    Ask an admin to assign them.
                  </td>
                </tr>
              )}
              {teacher?.classSubjects.map((cs) => {
                const classStudentCount = cs.isElective
                  ? cs._count.studentEnrollments
                  : cs.class._count.students;
                const scoreCount = cs._count.scores;
                const isComplete =
                  scoreCount >= classStudentCount && classStudentCount > 0;

                return (
                  <tr
                    key={cs.id}
                    className="hover:bg-bg-elevated transition-colors text-text-primary group"
                  >
                    <td className="px-6 py-4 font-mono font-bold text-primary">
                      {cs.class.name}
                    </td>
                    <td className="px-6 py-4 font-bold">{cs.subject.name}</td>
                    <td className="px-6 py-4">
                      {classStudentCount === 0 ? (
                        <span className="text-text-tertiary text-xs">
                          No students enrolled
                        </span>
                      ) : isComplete ? (
                        <span className="text-green-500 text-xs font-bold uppercase">
                          Completed
                        </span>
                      ) : (
                        <span className="text-text-tertiary text-xs">
                          {classStudentCount - scoreCount} Entries Remaining
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/teacher/scores/${cs.id}`}
                        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary hover:text-primary transition-colors"
                      >
                        Open Ledger <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
