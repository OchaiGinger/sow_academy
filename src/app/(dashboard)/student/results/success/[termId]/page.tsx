// app/(dashboard)/student/results/success/[termId]/page.tsx
// Success page: shows confetti then embeds the PDF from Cloudflare Workers subdomain.
import { auth } from "@/lib/auth";
import { headers, cookies } from "next/headers";
import { db } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ResultConfetti } from "../../../_components/result-confetti";
import { verifyResultAccessToken } from "@/lib/result-access";
import {
  getResultPdf,
  studentResultPdfKey,
} from "@/lib/result-pdf-r2";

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

  // Get the PDF URL from R2/Workers
  const objectKey = studentResultPdfKey(termId, student.id);
  let pdfUrl: string | null = null;
  try {
    const cached = await getResultPdf(objectKey);
    if (cached?.kind === "redirect") {
      pdfUrl = cached.url;
    }
  } catch {
    pdfUrl = null;
  }

  const fileName = `Result_${student.admissionNo.replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf`;

  return (
    <div className="min-h-screen flex flex-col">
      <ResultConfetti termId={termId} />
      
      <div className="flex-1 flex flex-col">
        <header className="bg-bg-surface border-b border-border-subtle px-4 py-3">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-text-primary">{student.user.name}</h1>
              <p className="text-sm text-text-secondary">{student.admissionNo} • {fileName}</p>
            </div>
            <a
              href={pdfUrl ?? `#`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline"
            >
              Open in new tab
            </a>
          </div>
        </header>

        <main className="flex-1 flex flex-col">
          {pdfUrl ? (
            <div className="flex-1 w-full bg-bg-elevated">
              <iframe
                src={pdfUrl}
                className="w-full h-full border-0"
                title={`${student.user.name}'s result`}
              />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-bg-surface">
              <div className="text-center p-8">
                <p className="text-text-secondary mb-4">Generating your result PDF…</p>
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent mx-auto" />
                <p className="mt-4 text-sm text-text-tertiary">
                  If this takes too long,{" "}
                  <a href={pdfUrl ?? `#`} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                    open the PDF directly
                  </a>
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
