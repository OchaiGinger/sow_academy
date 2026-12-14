// app/(dashboard)/layout.tsx
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const dynamic = "force-dynamic";

// FIX: Added STUDENT here
const ALLOWED_ROLES = ["PRINCIPAL", "TEACHER", "ADMIN", "STUDENT", "SUPER_ADMIN"] as const;
type AllowedRole = (typeof ALLOWED_ROLES)[number];

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const userRole = session.user.role as AllowedRole;

  // Now "STUDENT" won't trigger this redirect
  if (!ALLOWED_ROLES.includes(userRole)) redirect("/login");

  const isPrincipal = userRole === "PRINCIPAL";
  const isStudent = userRole === "STUDENT";
  const hasTeacherRole = userRole === "TEACHER" || isPrincipal;

  let isFormMaster = false;
  let schoolName: string | undefined;

  if (userRole === "ADMIN") {
    const school = await db.school.findFirst({
      where: { adminUserId: session.user.id },
      select: { name: true },
    });
    schoolName = school?.name;
  }

  // Only attempt teacher lookup if they aren't a student
  if (hasTeacherRole && !isStudent) {
    try {
      const teacherRecord = await db.teacher.findUnique({
        where: { userId: session.user.id },
        select: { formMasters: { select: { id: true } } },
      });
      isFormMaster = (teacherRecord?.formMasters.length ?? 0) > 0;
    } catch (err) {
      console.error("[DashboardLayout] teacher lookup failed:", err);
    }
  }

  return (
    <DashboardShell
      role={userRole}
      isFormMaster={isFormMaster}
      isPrincipal={isPrincipal}
      userId={session.user.id}
      schoolName={schoolName}
    >
      {children}
    </DashboardShell>
  );
}
