"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function DownloadFinalResultsButton({ termId }: { termId: string }) {
  const [isLoading, setIsLoading] = useState(false);

  async function download() {
    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/admin/results/export?termId=${encodeURIComponent(termId)}`,
      );
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        toast.error(body?.error ?? "Could not export the finalized results.");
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
        toast.success("Finalized results PDF downloaded.");
        return;
      }

      const pdfUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = pdfUrl;
      link.download = `Finalized_Results_${termId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000);
      toast.success("Finalized results PDF downloaded.");
    } catch {
      toast.error("Could not export the finalized results. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button onClick={download} disabled={isLoading} className="gap-2">
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Download className="h-4 w-4" />
      )}
      {isLoading ? "Preparing PDF…" : "Download approved & stamped results"}
    </Button>
  );
}
