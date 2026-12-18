// app/(dashboard)/student/results/success/[termId]/success-page-content.tsx
"use client";

import { useEffect, useState } from "react";
import { ResultConfetti } from "../../../_components/result-confetti";

export function SuccessPageContent({
  termId,
  admissionNo,
  admissionDisplay,
  fileName,
  pdfUrl,
  workerBase,
}: {
  termId: string;
  admissionNo: string;
  admissionDisplay: string;
  fileName: string;
  pdfUrl: string | null;
  workerBase: string;
}) {
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (countdown <= 0) {
      const successUrl = `${workerBase}/success/${encodeURIComponent(termId)}`;
      window.location.href = successUrl;
      return;
    }
    const timer = setInterval(() => {
      setCountdown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown, termId, workerBase]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bg-surface p-6 text-center">
      <ResultConfetti termId={termId} />
      <div className="max-w-sm w-full space-y-5">
        <div className="flex justify-center mb-3">
          <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mb-3">
            <svg className="w-9 h-9 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>
        <h2 className="text-xl font-bold text-text-primary">Result Downloaded</h2>
        <p className="text-sm text-text-secondary">
          Your result PDF has been downloaded to your device.
        </p>

        <div className="rounded border border-border-subtle bg-bg-elevated p-4 space-y-2 text-left">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase text-text-tertiary">Student</span>
            <span className="text-sm font-mono text-text-primary">{admissionNo}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase text-text-tertiary">Term</span>
            <span className="text-sm font-mono text-text-primary">{admissionDisplay}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase text-text-tertiary">File</span>
            <span className="text-sm font-mono text-text-primary truncate max-w-[200px]">{fileName}</span>
          </div>
        </div>

        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 mt-3 text-sm text-primary hover:underline"
          >
            Open in new tab
          </a>
        )}

        <p className="mt-4 text-[10px] text-text-tertiary">
          Redirecting to Cloudflare in <span id="countdown">{countdown}</span>s…
        </p>
      </div>
    </div>
  );
}
