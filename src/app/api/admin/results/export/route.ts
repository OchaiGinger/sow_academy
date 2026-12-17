import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/server-access";
import { getFinalizedResultPdfData } from "@/lib/result-pdf-data";
import { renderResultsPdf } from "@/lib/result-pdf";
import {
  getResultPdf,
  putResultPdf,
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
    return new Response(cached.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${cached.fileName}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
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

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
