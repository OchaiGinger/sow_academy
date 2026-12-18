// app/(dashboard)/student/results/success/[termId]/page.tsx
// Intermediate success page: shows confetti, then routes student to the
// Cloudflare PDF subdomain (R2), bypassing Render entirely.
import { auth } from "@/lib/auth";
import { headers, cookies } from "next/headers";
import { db } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ResultConfetti } from "../../../_components/result-confetti";
import { verifyResultAccessToken } from "@/lib/result-access";

export default async function ResultSuccessPage({
  params,
}: {
  params: Promise<{ termId: string }>;
}) {
  const { termId } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const student = await db.student.findUnique({
    where: { userId: session.user.id },
    select: { id: true, classId: true },
  });
  if (!student) redirect("/student");

  const classPassword = await db.termCardPassword.findUnique({
    where: { termId_classId: { termId, classId: student.classId } },
    select: { password: true },
  });

  const cookieStore = await cookies();
  const token = cookieStore.get(`result_verified_${termId}`)?.value;

  if (
    !classPassword ||
    !token ||
    !verifyResultAccessToken(token, student.id, termId, classPassword.password)
  ) {
    redirect("/student/results");
  }

  return <ResultConfetti termId={termId} />;
}
