import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { verifyResultAccessToken } from "@/lib/result-access";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  getResultPdf,
  putResultPdf,
  studentResultPdfKey,
} from "@/lib/result-pdf-r2";
import { cookies, headers } from "next/headers";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ termId: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { termId } = await params;
  const student = await db.student.findUnique({
    where: { userId: session.user.id },
    select: { id: true, classId: true, admissionNo: true },
  });
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 });

  const classPassword = await db.termCardPassword.findUnique({
    where: { termId_classId: { termId, classId: student.classId } },
    select: { password: true },
  });
  const cookieStore = await cookies();
  if (!classPassword || !verifyResultAccessToken(
    cookieStore.get(`result_verified_${termId}`)?.value,
    student.id,
    termId,
    classPassword.password,
  )) {
    return NextResponse.json({ error: "Verify your result access code first." }, { status: 403 });
  }

  const objectKey = studentResultPdfKey(termId, student.id);
  const cached = await getResultPdf(objectKey);
  if (cached) {
    return new Response(cached.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${cached.fileName}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  }

  const data = await getFinalizedResultPdfData(termId, student.id);
  if (!data.results.length) {
    return NextResponse.json(
      { error: "Your result is not yet approved and stamped." },
      { status: 409 },
    );
  }

  const pdf = Uint8Array.from(await renderResultsPdf(data));
  const fileLabel = student.admissionNo.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const fileName = `Result_${fileLabel}.pdf`;
  await putResultPdf(objectKey, pdf, fileName);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
