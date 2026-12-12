import Image from "next/image";
import { Maximize2, X } from "lucide-react";
import { useId, useRef } from "react";
import type { Snapshot } from "@/lib/agent/types";
import { MediaDownload } from "./media-download";
import { Button } from "./ui/button";

export function ImagePreview({
  media,
  description,
}: {
  media: Snapshot["media"][number];
  description: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  return (
    <>
      <button
        className="image-preview-trigger"
        type="button"
        aria-label="Open image preview"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Image
          src={media.url}
          alt={description}
          width={840}
          height={500}
          unoptimized
          onLoad={(event) => {
            // The final image can be taller than the generation preview.
            event.currentTarget.closest(".image-result")?.scrollIntoView({
              block: "nearest",
            });
          }}
        />
        <span className="image-preview-icon" aria-hidden="true">
          <Maximize2 size={16} />
        </span>
      </button>
      <dialog
        ref={dialog}
        className="image-preview-dialog"
        aria-labelledby={heading}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="image-preview-body">
          <div className="image-preview-toolbar">
            <h2 id={heading}>Image preview</h2>
            <MediaDownload media={media} />
            <Button
              type="button"
              variant="ghost"
              className="image-preview-close"
              aria-label="Close image preview"
              autoFocus
              onClick={() => dialog.current?.close()}
            >
              <X size={19} aria-hidden="true" />
            </Button>
          </div>
          <Image
            src={media.url}
            alt={description}
            width={840}
            height={500}
            unoptimized
          />
        </div>
      </dialog>
    </>
  );
}
