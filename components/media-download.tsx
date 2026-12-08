import { useState } from "react";
import { Download } from "lucide-react";
import { downloadError } from "@/lib/agent/errors";
import type { Snapshot } from "@/lib/agent/types";
import { Button } from "./ui/button";

export function MediaDownload({ media }: { media: Snapshot["media"][number] }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const sameOrigin = media.url.startsWith("/") && !media.url.startsWith("//");
  const url = media.downloadUrl ?? (sameOrigin ? media.url : undefined);

  async function save() {
    setFailed(false);
    setBusy(true);
    try {
      const response = await fetch(media.url, {
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) throw new Error(downloadError);
      const href = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = href;
      const fileName = new URL(media.url).pathname.split("/").pop();
      link.download = fileName || "forma-result";
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (url) {
    return (
      <Button asChild variant="outline" className="small-button">
        <a href={url} download>
          <Download size={15} />
          Download
        </a>
      </Button>
    );
  }
  return (
    <div>
      <Button
        type="button"
        variant="outline"
        className="small-button"
        disabled={busy}
        onClick={() => void save()}
      >
        <Download size={15} />
        {busy ? "Downloading…" : "Download"}
      </Button>
      {failed && <p role="status">{downloadError}</p>}
    </div>
  );
}
