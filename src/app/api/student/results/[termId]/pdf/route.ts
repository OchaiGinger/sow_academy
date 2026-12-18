import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import {
  decodeResultAccessTokenPayload,
  verifyResultAccessToken,
} from "@/lib/result-access";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  getResultPdf,
  putResultPdf,
  resultPdfDownloadResponse,
  studentResultPdfKey,
} from "@/lib/result-pdf-r2";
import { cookies, headers } from "next/headers";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ termId: string }> },
) {
  const { termId } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get(`result_verified_${termId}`)?.value;

  // The result access token is self-authorizing (signed, binds studentId +
  // termId + class password version). A valid token alone grants PDF access,
  // so a returning student does not need to log in again. Fall back to the
  // better-auth session when no token is present.
  let student = null;
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) {
    const s = await db.student.findUnique({
      where: { userId: session.user.id },
      select: { id: true, classId: true, admissionNo: true },
    });
    if (s && session.user.role === "STUDENT") student = s;
  }
  if (!student && token) {
    const decoded = decodeResultAccessTokenPayload(token);
    if (decoded?.termId === termId) {
      const s = await db.student.findUnique({
        where: { id: decoded.studentId },
        select: { id: true, classId: true, admissionNo: true },
      });
      if (s) student = s;
    }
  }
  if (!student) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const classPassword = await db.termCardPassword.findUnique({
    where: { termId_classId: { termId, classId: student.classId } },
    select: { password: true },
  });
  if (
    !classPassword ||
    !verifyResultAccessToken(token, student.id, termId, classPassword.password)
  ) {
    return NextResponse.json(
      { error: "Verify your result access code first." },
      { status: 403 },
    );
  }

  const objectKey = studentResultPdfKey(termId, student.id);

  // Try the object-store cache first (R2/S3). Always return a 302 redirect
  // to the public object URL so Render never streams PDF bytes through its
  // own RAM — Cloudflare/R2 handles the heavy lifting.
  let cached = null;
  try {
    cached = await getResultPdf(objectKey);
  } catch {
    cached = null;
  }
  if (cached) {
    return resultPdfDownloadResponse(cached);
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

  try {
    await putResultPdf(objectKey, pdf, fileName);
    const saved = await getResultPdf(objectKey);
    if (saved) return resultPdfDownloadResponse(saved);
  } catch {
    // Storage unavailable — cannot serve without R2; do not fall back to
    // streaming through Render (would spike RAM).
  }

  return NextResponse.json(
    { error: "Result storage is unavailable. Please try again later." },
    { status: 503 },
  );
}
