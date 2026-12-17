import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/server-access";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  getResultPdf,
  putResultPdf,
  resultPdfDownloadResponse,
  allResultsPdfKey,
} from "@/lib/result-pdf-r2";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await authorizeApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (denied) return denied;

  const termId = new URL(request.url).searchParams.get("termId");
  if (!termId) {
    return NextResponse.json({ error: "A term is required." }, { status: 400 });
  }

  const objectKey = allResultsPdfKey(termId);
  const cached = await getResultPdf(objectKey);
  if (cached) {
    return resultPdfDownloadResponse(cached);
  }

  const data = await getFinalizedResultPdfData(termId);
  if (!data.results.length) {
    return NextResponse.json(
      { error: "No approved and stamped results are available for this term." },
      { status: 404 },
    );
  }

  const pdf = Uint8Array.from(await renderResultsPdf(data));
  const fileName = `${data.termLabel}_Finalized_Results`
    .replace(/[^a-zA-Z0-9_-]+/g, "_");
  await putResultPdf(objectKey, pdf, `${fileName}.pdf`);

  const saved = await getResultPdf(objectKey);
  if (!saved) throw new Error("The generated results PDF was not saved to R2.");
  return resultPdfDownloadResponse(saved);
}
