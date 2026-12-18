import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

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

type R2Storage =
  | { kind: "worker"; bucket: PdfR2Bucket }
  | { kind: "s3"; client: S3Client; bucketName: string };

type ResultPdfDownload =
  | { kind: "stream"; body: ArrayBuffer; fileName: string }
  | { kind: "redirect"; url: string; fileName: string };

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";
let cachedS3Client: S3Client | null = null;

function getWorkerBucket(): PdfR2Bucket | null {
  if (isProductionBuild) return null;

  try {
    const { env } = getCloudflareContext();
    return (env as Cloudflare.Env).RESULT_PDFS as PdfR2Bucket;
  } catch {
    return null;
  }
}

function getStorage(): R2Storage | null {
  if (isProductionBuild) return null;

  const workerBucket = getWorkerBucket();
  if (workerBucket) return { kind: "worker", bucket: workerBucket };

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;
  const endpoint =
    process.env.R2_S3_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  const hasSomeS3Config = [
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
  ].some(Boolean);
  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !endpoint) {
    if (hasSomeS3Config || process.env.NODE_ENV === "production") {
      throw new Error(
        "Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME for R2 storage.",
      );
    }
    return null;
  }

  cachedS3Client ??= new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return { kind: "s3", client: cachedS3Client, bucketName };
}

export function studentResultPdfKey(termId: string, studentId: string) {
  return `results/${encodeURIComponent(termId)}/${encodeURIComponent(studentId)}.pdf`;
}

export function allResultsPdfKey(termId: string) {
  return `results/${encodeURIComponent(termId)}/all.pdf`;
}

function safeFileName(fileName: string) {
  return fileName.replace(/[\r\n"\\]/g, "_");
}

export async function getResultPdf(key: string, options?: { forceStream?: boolean }): Promise<ResultPdfDownload | null> {
  const storage = getStorage();
  if (!storage) {
    throw new Error("Cloudflare R2 storage is not configured.");
  }

  // Use Cloudflare Workers subdomain for public PDF access
  const publicBase = process.env.NEXT_PUBLIC_PDF_URL || "https://sowa-academy.caudel.workers.dev";
  const forceStream = options?.forceStream ?? false;

  if (storage.kind === "worker") {
    const object = await storage.bucket.get(key);
    if (!object) return null;

    const fileName =
      object.customMetadata?.fileName ||
      key.split("/").pop() ||
      "result.pdf";

    const body =
      object.body instanceof ArrayBuffer
        ? object.body
        : await new Response(object.body).arrayBuffer();

    // For server-side (export, etc.), stream directly
    if (forceStream) {
      return { kind: "stream", body, fileName };
    }

    // For client-side, redirect to Cloudflare Workers subdomain
    return {
      kind: "redirect",
      url: `${publicBase.replace(/\/$/, "")}/results/${key}`,
      fileName,
    };
  }

  let head;
  try {
    head = await storage.client.send(
      new HeadObjectCommand({ Bucket: storage.bucketName, Key: key }),
    );
  } catch (error) {
    if (
      error instanceof S3ServiceException &&
      error.$metadata.httpStatusCode === 404
    ) {
      return null;
    }
    throw error;
  }

  const fileName =
    head.Metadata?.filename || key.split("/").pop() || "result.pdf";

  // For server-side (export, etc.), read directly from R2/S3
  if (forceStream) {
    const object = await storage.client.send(
      new GetObjectCommand({
        Bucket: storage.bucketName,
        Key: key,
      }),
    );
    const buffer = await new Response(object.Body as ReadableStream<Uint8Array> | null).arrayBuffer();
    return { kind: "stream", body: buffer as ArrayBuffer, fileName };
  }

  // Use Cloudflare Workers subdomain for public access if configured
  if (publicBase) {
    return {
      kind: "redirect",
      url: `${publicBase.replace(/\/$/, "")}/results/${key}`,
      fileName,
    };
  }

  const url = await getSignedUrl(
    storage.client,
    new GetObjectCommand({
      Bucket: storage.bucketName,
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `attachment; filename="${safeFileName(fileName)}"`,
    }),
    { expiresIn: 300 },
  );
  return { kind: "redirect", url, fileName };
}

export function resultPdfDownloadResponse(download: ResultPdfDownload) {
  if (download.kind === "redirect") {
    return new Response(null, {
      status: 302,
      headers: {
        Location: download.url,
        "Cache-Control": "private, no-store, no-transform",
      },
    });
  }

  // Stream the PDF directly
  return new Response(download.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeFileName(download.fileName)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function putResultPdf(
  key: string,
  pdf: Uint8Array,
  fileName: string,
) {
  const storage = getStorage();
  if (!storage) {
    throw new Error("Cloudflare R2 storage is not configured.");
  }

  if (storage.kind === "worker") {
    await storage.bucket.put(key, pdf, {
      httpMetadata: { contentType: "application/pdf" },
      customMetadata: { fileName: safeFileName(fileName) },
    });
    return;
  }

  await storage.client.send(
    new PutObjectCommand({
      Bucket: storage.bucketName,
      Key: key,
      Body: pdf,
      ContentType: "application/pdf",
      Metadata: { filename: safeFileName(fileName) },
    }),
  );
}

async function invalidateS3Prefix(
  client: S3Client,
  bucketName: string,
  prefix: string,
) {
  let continuationToken: string | undefined;

  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );
    const objects = (page.Contents ?? [])
      .filter((object) => object.Key)
      .map((object) => ({ Key: object.Key }));

    if (objects.length) {
      await client.send(
        new DeleteObjectsCommand({
          Bucket: bucketName,
          Delete: { Objects: objects, Quiet: true },
        }),
      );
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);
}

export async function invalidateTermResultPdfs(termId: string) {
  const storage = getStorage();
  if (!storage) return;

  const prefix = `results/${encodeURIComponent(termId)}/`;
  if (storage.kind === "s3") {
    await invalidateS3Prefix(storage.client, storage.bucketName, prefix);
    return;
  }

  let cursor: string | undefined;
  do {
    const page = await storage.bucket.list({ prefix, cursor });
    if (page.objects.length) {
      await storage.bucket.delete(page.objects.map((object) => object.key));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

export async function invalidateStudentResultPdf(
  termId: string,
  studentId: string,
) {
  const storage = getStorage();
  if (!storage) return;

  const key = studentResultPdfKey(termId, studentId);
  if (storage.kind === "s3") {
    await storage.client.send(
      new DeleteObjectCommand({ Bucket: storage.bucketName, Key: key }),
    );
    return;
  }
  await storage.bucket.delete(key);
}

export async function invalidateAllResultPdfs() {
  const storage = getStorage();
  if (!storage) return;

  if (storage.kind === "s3") {
    await invalidateS3Prefix(storage.client, storage.bucketName, "results/");
    return;
  }

  let cursor: string | undefined;
  do {
    const page = await storage.bucket.list({ prefix: "results/", cursor });
    if (page.objects.length) {
      await storage.bucket.delete(page.objects.map((object) => object.key));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

export async function listTermResultPdfs(termId: string): Promise<string[]> {
  const storage = getStorage();
  if (!storage) return [];

  const prefix = `results/${encodeURIComponent(termId)}/`;
  const studentIds: string[] = [];

  if (storage.kind === "s3") {
    let continuationToken: string | undefined;
    do {
      const page = await storage.client.send(
        new ListObjectsV2Command({
          Bucket: storage.bucketName,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        }),
      );
      for (const object of page.Contents ?? []) {
        if (object.Key) {
          // Extract studentId from key: results/{termId}/{studentId}.pdf
          const studentId = object.Key.replace(prefix, "").replace(/\.pdf$/, "");
          if (studentId) studentIds.push(decodeURIComponent(studentId));
        }
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);
    return studentIds;
  }

  let cursor: string | undefined;
  do {
    const page = await storage.bucket.list({ prefix, cursor });
    for (const object of page.objects) {
      const studentId = object.key.replace(prefix, "").replace(/\.pdf$/, "");
      if (studentId) studentIds.push(decodeURIComponent(studentId));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return studentIds;
}
