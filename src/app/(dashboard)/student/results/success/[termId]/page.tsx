// app/(dashboard)/student/results/success/[termId]/page.tsx
// Success page: confirms PDF download then reroutes to Cloudflare Workers subdomain.
import { auth } from "@/lib/auth";
import { headers, cookies } from "next/headers";
import { db } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { verifyResultAccessToken } from "@/lib/result-access";
import {
  getResultPdf,
  studentResultPdfKey,
} from "@/lib/result-pdf-r2";
import { SuccessPageContent } from "./success-page-content";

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
    select: { id: true, classId: true, admissionNo: true, user: { select: { name: true } } },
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

  const objectKey = studentResultPdfKey(termId, student.id);
  let pdfUrl: string | null = null;
  try {
    const cached = await getResultPdf(objectKey, { forceStream: true });
    if (cached?.kind === "redirect") {
      pdfUrl = cached.url;
    }
  } catch {
    pdfUrl = null;
  }

  const fileName = `Result_${student.admissionNo.replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf`;
  const admissionDisplay = student.admissionNo.replace(/[^A-Z0-9]+/g, "/").replace(/^\/+|\/+$/g, "") || student.admissionNo;

  const publicBase =
    typeof process !== "undefined" && process.env.NEXT_PUBLIC_PDF_URL
      ? process.env.NEXT_PUBLIC_PDF_URL.replace(/\/$/, "")
      : "https://sow-academy.caudel.workers.dev";

  return (
    <SuccessPageContent
      termId={termId}
      admissionNo={student.admissionNo}
      admissionDisplay={admissionDisplay}
      fileName={fileName}
      pdfUrl={pdfUrl}
      workerBase={publicBase}
    />
  );
}
