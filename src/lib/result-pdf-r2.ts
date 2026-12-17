import { getCloudflareContext } from "@opennextjs/cloudflare";

type PdfR2Object = {
  body: ReadableStream | ArrayBuffer;
  customMetadata?: Record<string, string>;
};

type PdfR2Bucket = {
  get(key: string): Promise<PdfR2Object | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: {
      httpMetadata?: { contentType?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
  list(options?: { prefix?: string; cursor?: string }): Promise<{
    objects: Array<{ key: string }>;
    truncated: boolean;
    cursor?: string;
  }>;
};

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";

function getBucket(): PdfR2Bucket | null {
  if (isProductionBuild) return null;

  try {
    const { env } = getCloudflareContext();
    return ((env as unknown as { RESULT_PDFS?: PdfR2Bucket }).RESULT_PDFS ?? null);
  } catch {
    return null;
  }
}

export function studentResultPdfKey(termId: string, studentId: string) {
  return `results/${encodeURIComponent(termId)}/${encodeURIComponent(studentId)}.pdf`;
}

export function allResultsPdfKey(termId: string) {
  return `results/${encodeURIComponent(termId)}/all.pdf`;
}

export async function getResultPdf(key: string) {
  const bucket = getBucket();
  if (!bucket) {
    throw new Error("Cloudflare R2 RESULT_PDFS binding is required.");
  }

  const object = await bucket.get(key);
  if (!object) return null;

  const fileName =
    object.customMetadata?.fileName ||
    key.split("/").pop() ||
    "result.pdf";
  const arrayBuffer =
    object.body instanceof ArrayBuffer
      ? object.body
      : await new Response(object.body).arrayBuffer();

  return { body: arrayBuffer, fileName };
}

export async function putResultPdf(
  key: string,
  pdf: Uint8Array,
  fileName: string,
) {
  const bucket = getBucket();
  if (!bucket) {
    throw new Error("Cloudflare R2 RESULT_PDFS binding is required.");
  }

  await bucket.put(key, pdf, {
    httpMetadata: { contentType: "application/pdf" },
    customMetadata: { fileName },
  });
}

export async function invalidateTermResultPdfs(termId: string) {
  const bucket = getBucket();
  if (!bucket) return;

  const prefix = `results/${encodeURIComponent(termId)}/`;
  let cursor: string | undefined;

  do {
    const page = await bucket.list({ prefix, cursor });
    if (page.objects.length) {
      await bucket.delete(page.objects.map((object) => object.key));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

export async function invalidateStudentResultPdf(
  termId: string,
  studentId: string,
) {
  const bucket = getBucket();
  if (!bucket) return;

  await bucket.delete(studentResultPdfKey(termId, studentId));
}

export async function invalidateAllResultPdfs() {
  const bucket = getBucket();
  if (!bucket) return;

  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: "results/", cursor });
    if (page.objects.length) {
      await bucket.delete(page.objects.map((object) => object.key));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}
