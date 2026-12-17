"use client";

import { useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { verifyResultCode } from "@/app/actions/result-actions";

export function ResultAccessModal({
  classId,
  termId,
  termLabel,
  resultCode,
  isFinalized,
}: {
  classId: string;
  termId: string | null;
  termLabel: string;
  resultCode: string | null;
  isFinalized: boolean;
}) {
  const [open, setOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadResult() {
    if (!termId || !resultCode || isLoading) return;

    setIsLoading(true);
    setError(null);
    try {
      const verified = await verifyResultCode(termId, classId, resultCode);
      if (!verified.success) {
        setError(verified.error ?? "Could not verify your result code.");
        return;
      }

      const response = await fetch(
        `/api/student/results/${encodeURIComponent(termId)}/pdf`,
      );
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        setError(body?.error ?? "Could not download your result.");
        return;
      }

      if (response.headers.get("content-type")?.includes("application/json")) {
        const body = await response.json() as { downloadUrl?: string };
        if (!body.downloadUrl) throw new Error("The PDF download link was missing.");
        const link = document.createElement("a");
        link.href = body.downloadUrl;
        link.rel = "noreferrer";
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
      }

      const pdfUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = pdfUrl;
      link.download = `Result_${termId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000);
    } catch {
      setError("Could not download your result. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-sm bg-primary px-4 py-3 text-xs font-black uppercase text-bg-base"
      >
        Show result access code
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-result-access-title"
        className="w-full max-w-md rounded-sm border border-border-subtle bg-bg-surface p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-primary">
              {termLabel}
            </p>
            <h2
              id="student-result-access-title"
              className="mt-1 text-xl font-black text-text-primary"
            >
              Your result access code
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close result access"
            className="rounded p-1 text-text-secondary hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {resultCode ? (
          <>
            <p className="mt-4 text-sm leading-relaxed text-text-secondary">
              Your personal code combines your student serial with the class
              result password. Keep it private.
            </p>
            <p className="mt-4 rounded border border-border-default bg-bg-elevated px-4 py-3 text-center font-mono text-xl font-black tracking-[0.2em] text-text-primary">
              {resultCode}
            </p>
            <button
              type="button"
              onClick={downloadResult}
              disabled={!isFinalized || isLoading}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-4 py-3 text-sm font-black uppercase text-bg-base disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isLoading ? "Preparing PDF…" : "View result (PDF)"}
            </button>
            {!isFinalized && (
              <p className="mt-3 text-center text-xs text-text-secondary">
                Your PDF will be available after the result is approved and stamped.
              </p>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-text-secondary">
            {termId
              ? "The result password for your class has not been set yet."
              : "There is no active term at the moment."}
          </p>
        )}

        {error && (
          <p role="alert" className="mt-3 text-center text-xs font-semibold text-destructive">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
