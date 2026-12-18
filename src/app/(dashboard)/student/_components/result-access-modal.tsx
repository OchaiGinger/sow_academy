"use client";

import { useState } from "react";
import { Download, Loader2, X, Copy, Check } from "lucide-react";
import { verifyResultCode } from "@/app/actions/result-actions";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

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
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function copyResultCode() {
    if (!resultCode) return;
    await navigator.clipboard.writeText(resultCode);
    setCopied(true);
    toast.success("Result code copied!");
    setTimeout(() => setCopied(false), 2000);
  }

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

      // Download PDF locally first from Cloudflare subdomain
      const pdfBase =
        typeof process !== "undefined" && process.env.NEXT_PUBLIC_PDF_URL
          ? process.env.NEXT_PUBLIC_PDF_URL.replace(/\/$/, "")
          : window.location.origin;
      const pdfUrl = `${pdfBase}/api/student/results/${encodeURIComponent(termId)}/pdf`;

      const response = await fetch(pdfUrl);
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Result_${termId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } else {
        const err = await response.json().catch(() => ({ error: "PDF download failed" }));
        setError(err.error ?? "Could not download PDF.");
        return;
      }

      // Then navigate to success page
      router.push(`/student/results/success/${termId}`);
    } catch (err: unknown) {
      console.error("[downloadResult] error:", err);
      const message = err instanceof Error ? err.message : "Could not verify your result code. Please try again.";
      setError(message);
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
            <div className="mt-4 relative">
              <p className="rounded border border-border-default bg-bg-elevated px-4 py-3 text-center font-mono text-xl font-black tracking-[0.2em] text-text-primary">
                {resultCode}
              </p>
              <button
                type="button"
                onClick={copyResultCode}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-primary"
                aria-label="Copy result code"
              >
                {copied ? (
                  <Check className="h-5 w-5 text-success" />
                ) : (
                  <Copy className="h-5 w-5" />
                )}
              </button>
            </div>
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
