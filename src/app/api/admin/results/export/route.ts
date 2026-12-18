import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/server-access";
import { db } from "@/lib/prisma";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  putResultPdf,
  studentResultPdfKey,
  listTermResultPdfs,
} from "@/lib/result-pdf-r2";

export const runtime = "nodejs";

function safeFilePart(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "student";
}

export async function GET(request: Request) {
  if (process.env.CLOUDFLARE_WORKER === "true") {
    return NextResponse.json(
      { error: "Admin export not available on Cloudflare. Use Render URL." },
      { status: 503 },
    );
  }
  const denied = await authorizeApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const termId = searchParams.get("termId");
  const studentId = searchParams.get("studentId");

  if (!termId || !studentId) {
    return NextResponse.json(
      { error: "termId and studentId are required." },
      { status: 400 },
    );
  }

  // Check if PDF already exists in R2 (resumable export)
  const existingPdfs = await listTermResultPdfs(termId);
  if (existingPdfs.includes(studentId)) {
    const objectKey = studentResultPdfKey(termId, studentId);
    const publicBase =
      process.env.NEXT_PUBLIC_PDF_URL ||
      "https://sowa-academy.caudel.workers.dev";
    const pdfUrl = `${publicBase.replace(/\/$/, "")}/results/${objectKey}`;
    return NextResponse.json({
      success: true,
      alreadyExists: true,
      pdfUrl,
      message: "PDF already exists in R2, skipped generation.",
    });
  }

  const result = await db.termResult.findUnique({
    where: { studentId_termId: { studentId, termId } },
    include: {
      student: {
        select: {
          id: true,
          admissionNo: true,
          user: { select: { name: true } },
        },
      },
    },
  });

  if (!result) {
    return NextResponse.json(
      { error: "Result not found for this student and term." },
      { status: 404 },
    );
  }
  if (!result.isApproved || !result.isStamped) {
    return NextResponse.json(
      { error: "Result is not approved and stamped yet." },
      { status: 409 },
    );
  }

  const data = await getFinalizedResultPdfData(termId, studentId);
  if (!data.results.length) {
    return NextResponse.json({ error: "No result data found." }, { status: 404 });
  }

  const pdf = Uint8Array.from(await renderResultsPdf(data));
  const fileName = `Result_${safeFilePart(result.student.admissionNo)}.pdf`;
  const objectKey = studentResultPdfKey(termId, studentId);

  await putResultPdf(objectKey, pdf, fileName);

  const publicBase =
    process.env.NEXT_PUBLIC_PDF_URL ||
    "https://sowa-academy.caudel.workers.dev";
  const pdfUrl = `${publicBase.replace(/\/$/, "")}/results/${objectKey}`;

  return NextResponse.json({
    success: true,
    pdfUrl,
    fileName,
    student: {
      id: result.student.id,
      admissionNo: result.student.admissionNo,
      name: result.student.user.name,
    },
  });
}
