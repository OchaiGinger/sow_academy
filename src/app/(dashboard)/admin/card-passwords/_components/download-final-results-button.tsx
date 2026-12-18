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

      const zipUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = zipUrl;
      link.download = `Finalized_Results_${termId}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(zipUrl), 1000);
      toast.success("Individual result PDFs downloaded and saved to R2.");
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
      {isLoading ? "Preparing student PDFs…" : "Download individual result PDFs"}
    </Button>
  );
}
