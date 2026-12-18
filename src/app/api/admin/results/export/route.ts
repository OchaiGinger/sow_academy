import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/server-access";
import { db } from "@/lib/prisma";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  getResultPdf,
  putResultPdf,
  studentResultPdfKey,
} from "@/lib/result-pdf-r2";
import { ZipArchive } from "archiver";
import { PassThrough } from "stream";

export const runtime = "nodejs";
const BATCH_SIZE = 5;

function safeFilePart(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "student";
}

export async function GET(request: Request) {
  // Admin export queries the DB (Prisma/Hyperdrive) which needs Node.js crypto.
  // Cloudflare Workers doesn't support that — run export on Render instead.
  if (process.env.CLOUDFLARE_WORKER === "true") {
    return NextResponse.json(
      { error: "Admin export not available on Cloudflare. Use Render URL." },
      { status: 503 },
    );
  }
  const denied = await authorizeApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (denied) return denied;

  const termId = new URL(request.url).searchParams.get("termId");
  if (!termId) {
    return NextResponse.json({ error: "A term is required." }, { status: 400 });
  }

  const where = { termId, isApproved: true, isStamped: true };
  const resultCount = await db.termResult.count({ where });
  if (!resultCount) {
    return NextResponse.json(
      { error: "No approved and stamped results are available for this term." },
      { status: 404 },
    );
  }

  const zipName = `Finalized_Results_${termId}.zip`;
  const stream = new PassThrough();
  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.pipe(stream);

  let cursor: { id: string } | undefined;

  try {
    while (true) {
      const batch = await db.termResult.findMany({
        where,
        select: {
          id: true,
          studentId: true,
          student: {
            select: {
              admissionNo: true,
              user: { select: { name: true } },
            },
          },
        },
        orderBy: { studentId: "asc" },
        take: BATCH_SIZE,
        ...(cursor ? { cursor, skip: 1 } : {}),
      });

      if (batch.length === 0) break;

      for (const result of batch) {
        const fileName = `${safeFilePart(result.student.admissionNo)}_${safeFilePart(result.student.user.name)}_${result.studentId}.pdf`;
        const objectKey = studentResultPdfKey(termId, result.studentId);
        const cached = await getResultPdf(objectKey, { forceStream: true });

        let pdfData: Uint8Array;

        if (cached?.kind === "stream") {
          pdfData = new Uint8Array(cached.body);
        } else if (cached?.kind === "redirect") {
          const response = await fetch(cached.url);
          if (!response.ok || !response.body) {
            throw new Error(`Could not read the cached PDF for student ${result.studentId}.`);
          }
          pdfData = new Uint8Array(await response.arrayBuffer());
        } else {
          const data = await getFinalizedResultPdfData(termId, result.studentId);
          if (!data.results.length) continue;
          pdfData = new Uint8Array(await renderResultsPdf(data));
          await putResultPdf(objectKey, pdfData, fileName);
        }

        // Stream each PDF into the zip immediately — never buffer all PDFs in RAM
        archive.append(Buffer.from(pdfData), { name: fileName });
      }

      cursor = { id: batch[batch.length - 1].id };
    }

    archive.finalize();
  } catch (error) {
    console.error("Failed to export individual student PDFs:", error);
    archive.destroy();
    stream.end();
    return NextResponse.json(
      { error: "Failed to generate ZIP export." },
      { status: 500 },
    );
  }

  return new Response(stream as unknown as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${zipName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
