"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type Student = {
  id: string;
  name: string;
  admissionNo: string;
};

export function DownloadFinalResultsButton({
  termId,
  students,
}: {
  termId: string;
  students: Student[];
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  async function download() {
    setIsLoading(true);
    setProgress({ done: 0, total: students.length });
    let generated = 0;
    let skipped = 0;
    let failed = 0;

    try {
      for (const student of students) {
        const response = await fetch(
          `/api/admin/results/export?termId=${encodeURIComponent(termId)}&studentId=${encodeURIComponent(student.id)}`,
        );
        setProgress({ done: progress.done + 1, total: students.length });

        if (response.status === 409 || response.status === 404) {
          skipped += 1;
          continue;
        }
        if (!response.ok) {
          failed += 1;
          continue;
        }

        generated += 1;
      }

      const parts = [];
      if (generated) parts.push(`Generated ${generated} PDF${generated === 1 ? "" : "s"}`);
      if (skipped) parts.push(`${skipped} not ready yet`);
      if (failed) parts.push(`${failed} failed`);

      if (failed === students.length) {
        toast.error("Could not generate any result PDFs. Please try again.");
      } else if (parts.length) {
        toast.success(parts.join(", "));
      } else {
        toast.success("All result PDFs are up to date.");
      }
    } catch {
      toast.error("Could not generate the result PDFs. Please try again.");
    } finally {
      setIsLoading(false);
      setProgress({ done: 0, total: 0 });
    }
  }

  return (
    <Button onClick={download} disabled={isLoading} className="gap-2">
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {progress.total > 0 && (
            <span className="text-xs">{progress.done}/{progress.total}</span>
          )}
        </>
      ) : (
        <Download className="h-4 w-4" />
      )}
      {isLoading ? "Generating student PDFs…" : "Generate student result PDFs"}
    </Button>
  );
}
