// app/(dashboard)/student/page.tsx
import { StatsCard } from "@/components/shared/stats-card";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Unlock, Lock, FileText } from "lucide-react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { generateStudentResultCode } from "@/lib/result-access";
import {
  getCachedStudentByUserId,
  getCachedStudentDashboardData,
  getCachedSchoolBranding,
} from "@/lib/cached-queries";
import { CARD_CSS, IdCard } from "@/components/id-cards/id-card";

export default async function StudentDashboard() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/login");

  const student = await getCachedStudentByUserId(session.user.id);

  if (!student)
    return <div className="p-8 text-center">Student profile not found.</div>;

  const [{ activeTerm, registeredSubjects }, school] = await Promise.all([
    getCachedStudentDashboardData(student.id, student.classId),
    getCachedSchoolBranding(),
  ]);

  const isReleased = !!activeTerm?.cardPassword.length;
  const personalResultCode = isReleased && activeTerm
    ? generateStudentResultCode(
        activeTerm.cardPassword[0].password,
        activeTerm.id,
        student.resultSerial,
      )
    : null;

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500 px-4 md:px-0">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h2 className="text-2xl md:text-3xl font-black tracking-tighter text-text-primary">
            Welcome, {session.user.name}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-bg-elevated border-border-default text-text-secondary tabular font-mono text-[10px] uppercase">
              {student.admissionNo}
            </Badge>
            <Badge className="bg-accent-muted text-primary border-primary/20 tabular font-mono text-[10px] uppercase">
              {student.class.name}
            </Badge>
          </div>
        </div>

        {/* Student Photo */}
        <div className="flex-shrink-0">
          <div className="w-20 h-20 md:w-24 md:h-24 rounded-full border-2 border-primary/20 overflow-hidden bg-muted/30 flex items-center justify-center">
            {student.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.photo}
                alt={`${session.user.name}'s passport`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-3xl md:text-4xl font-bold text-primary/50">
                {session.user.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
        </div>
      </div>

      <section className="bg-bg-surface border border-border-subtle rounded-sm p-5 md:p-6">
        <div className="mb-4">
          <h2 className="text-xs md:text-sm font-bold uppercase tracking-wider">
            My Student ID Card
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            Your school ID card is available here for reference.
          </p>
        </div>
        <style>{CARD_CSS}</style>
        <div className="flex justify-center overflow-x-auto py-2">
          <IdCard
            student={student}
            school={{
              name: school?.name ?? "SOWA Academy",
              email: school?.email ?? "",
              logoUrl: school?.logoUrl ?? null,
            }}
            logo={school?.logoUrl ?? undefined}
            sessionLabel={activeTerm?.session.name ?? "Student ID"}
          />
        </div>
      </section>

      {/* Stats Grid - Responsive Column Spans */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard label="Registered Subjects" value={registeredSubjects} />
        <StatsCard label="Term Average" value="0.0" trend="neutral" />
        <StatsCard label="Class Rank" value="-" />
        <StatsCard
          label="Status"
          value={isReleased ? "RELEASED" : "COMPILING"}
          accent={!isReleased}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
        <div className="bg-bg-surface border border-border-subtle rounded-sm p-5 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs md:text-sm font-bold uppercase tracking-wider">My Result Access Card</h2>
            <Badge className="font-mono text-[10px]">{activeTerm?.name ?? "NO ACTIVE TERM"}</Badge>
          </div>
          <div className="rounded border border-border-default bg-bg-elevated p-4 space-y-3">
            <div className="flex justify-between gap-4 text-xs">
              <span className="text-text-secondary">Student serial</span>
              <strong className="font-mono tracking-wider">{student.resultSerial}</strong>
            </div>
            <div className="flex justify-between gap-4 text-xs">
              <span className="text-text-secondary">Admission number</span>
              <strong className="font-mono">{student.admissionNo}</strong>
            </div>
            <div className="border-t border-border-default pt-3">
              <p className="text-[10px] uppercase tracking-wider text-text-secondary">Term result code</p>
              <p className="font-mono text-xl font-black tracking-[0.2em] mt-1">
                {personalResultCode ?? "NOT RELEASED"}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-text-secondary mt-3">
            Your result code is unique to you and this term. Do not share it with other students.
          </p>
          {personalResultCode && (
            <Link href="/student/results" className="inline-flex mt-4 text-xs font-bold text-primary underline underline-offset-4">
              Open my results
            </Link>
          )}
        </div>

        {/* Result Access Control Card */}
        <div className="bg-bg-surface border border-border-subtle rounded-sm p-5 md:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xs md:text-sm font-bold uppercase tracking-wider">
              Term Result Access
            </h2>
            <Badge
              className={`${isReleased ? "bg-success/10 text-success border-success/20" : "bg-warning/10 text-warning border-warning/20"} text-[10px] font-bold`}
            >
              {isReleased ? "AVAILABLE" : "PROCESSING"}
            </Badge>
          </div>

          <div className="flex flex-col items-center justify-center py-6 md:py-10 space-y-4 text-center">
            <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-bg-elevated flex items-center justify-center border border-border-default mb-2">
              {!isReleased ? (
                <Lock className="w-6 h-6 md:w-8 md:h-8 text-text-tertiary" />
              ) : (
                <Unlock className="w-6 h-6 md:w-8 md:h-8 text-primary" />
              )}
            </div>

            <div className="space-y-1 max-w-xs">
              <p className="text-text-primary font-bold text-base md:text-lg">
                {isReleased ? "Unlock Result Card" : "Results Not Ready"}
              </p>
              <p className="text-text-secondary text-[11px] md:text-xs leading-relaxed">
                {isReleased
                  ? "Enter the 6-digit clearance code provided by your Form Master."
                  : "The administration is currently finalizing the broadsheet. Please check back later."}
              </p>
            </div>

            <div className="w-full max-w-xs space-y-3 pt-4">
              {isReleased ? (
                <>
                  <input
                    type="text"
                    placeholder="ENTER CODE"
                    className="w-full p-3 bg-bg-input border border-border-default text-center font-mono font-bold tracking-widest uppercase text-sm rounded-sm focus:ring-1 focus:ring-primary outline-none"
                  />
                  <Button className="w-full bg-primary text-white font-black uppercase tracking-tighter py-6">
                    View Official Result
                  </Button>
                </>
              ) : (
                <Button
                  disabled
                  className="w-full font-bold opacity-50 cursor-not-allowed py-6"
                >
                  Access Restricted
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Notices Section */}
        <div className="bg-bg-surface border border-border-subtle rounded-sm p-5 md:p-6">
          <div className="flex items-center gap-2 mb-6">
            <FileText className="w-4 h-4 text-text-tertiary" />
            <h2 className="text-xs md:text-sm font-bold uppercase tracking-wider">
              Academic Notices
            </h2>
          </div>

          <div className="space-y-4">
            <div className="p-4 border-l-4 border-primary bg-bg-elevated rounded-r-sm">
              <p className="text-[10px] font-black uppercase text-primary tracking-widest mb-1">
                Upcoming Milestone
              </p>
              <p className="text-sm font-bold text-text-primary">
                Next Term Resumption
              </p>
              <p className="text-xs text-text-secondary mt-1 tabular">
                Scheduled Date:{" "}
                {activeTerm?.nextTermDate
                  ? activeTerm.nextTermDate.toDateString()
                  : "To be announced"}
              </p>
            </div>

            <p className="text-[10px] text-text-tertiary italic text-center mt-8 px-2">
              Official school stamps are applied automatically to all generated
              PDF result cards.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
