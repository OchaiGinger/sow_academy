import { NextResponse } from "next/server";
import { ZipArchive } from "archiver";
import { once } from "node:events";
import { PassThrough, Readable } from "node:stream";
import { authorizeApiRole } from "@/lib/server-access";
import { db } from "@/lib/prisma";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  getResultPdf,
  putResultPdf,
  studentResultPdfKey,
} from "@/lib/result-pdf-r2";

export const runtime = "nodejs";
const BATCH_SIZE = 5;

function safeFilePart(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "student";
}

export async function GET(request: Request) {
  // Admin export uses Node.js streams (archiver) — not compatible with Cloudflare Workers.
  // Run this endpoint on Render instead.
  if (process.env.CLOUDFLARE_WORKER === "true") {
    return NextResponse.json(
      { error: "Admin export unavailable on Cloudflare. Use Render URL." },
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

  const archive = new ZipArchive({ zlib: { level: 1 } });
  const output = new PassThrough();
  archive.on("warning", (error: Error) => archive.emit("error", error));
  archive.on("error", (error: Error) => {
    console.error("Student results ZIP failed:", error);
    output.destroy(error);
  });
  archive.pipe(output);

  void (async () => {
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

          if (cached?.kind === "stream") {
            const entryReady = once(archive, "entry");
            archive.append(Buffer.from(cached.body), { name: fileName });
            await entryReady;
            continue;
          }

          if (cached?.kind === "redirect") {
            const response = await fetch(cached.url);
            if (!response.ok || !response.body) {
              throw new Error(
                `Could not read the cached PDF for student ${result.studentId}.`,
              );
            }

            const entryReady = once(archive, "entry");
            const webStream = response.body as unknown as import("node:stream/web").ReadableStream;
            archive.append(Readable.fromWeb(webStream), { name: fileName });
            await entryReady;
            continue;
          }

          const data = await getFinalizedResultPdfData(termId, result.studentId);
          if (!data.results.length) continue;

          const pdf = await renderResultsPdf(data);
          await putResultPdf(objectKey, pdf, fileName);
          const entryReady = once(archive, "entry");
          archive.append(pdf, { name: fileName });
          await entryReady;
        }

        cursor = { id: batch[batch.length - 1].id };
      }

      await archive.finalize();
    } catch (error) {
      console.error("Failed to export individual student PDFs:", error);
      archive.abort();
      output.destroy(
        error instanceof Error ? error : new Error(String(error)),
      );
    }
  })();

  const zipName = `Finalized_Results_${termId}.zip`;
  return new Response(Readable.toWeb(output) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${zipName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
