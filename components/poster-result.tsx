import { Download, PencilLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { posterFormats, posterLimits, type PosterBrief } from "@/lib/poster";
import { posterExportError } from "@/lib/agent/errors";
import { MediaDownload } from "./media-download";

function wrapHeadline(
  context: CanvasRenderingContext2D,
  headline: string,
  width: number,
) {
  const lines: string[] = [];
  let line = "";
  for (const word of headline.split(/\s+/)) {
    const candidate = line ? line + " " + word : word;
    if (line && context.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

export function PosterResult({
  url,
  downloadUrl,
  brief,
}: {
  url: string;
  downloadUrl?: string;
  brief: PosterBrief;
}) {
  const [business, setBusiness] = useState(brief.business);
  const [headline, setHeadline] = useState(brief.headline);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = posterFormats[brief.format];
  const title = headline.trim() || business.trim();
  const byline = headline.trim() ? business.trim() : "";

  useEffect(() => {
    const artwork = new window.Image();
    artwork.crossOrigin = "anonymous";
    artwork.src = url;
    let active = true;
    artwork.decode().then(
      () => {
        if (active) setImage(artwork);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [url]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !image) return;

    const inset = width * 0.08;
    const textWidth = width - 2 * inset;
    const artHeight = Math.round(height * 0.66);
    const scale = Math.max(
      width / image.naturalWidth,
      artHeight / image.naturalHeight,
    );
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    context.clearRect(0, 0, width, height);
    context.drawImage(
      image,
      (width - imageWidth) / 2,
      (artHeight - imageHeight) / 2,
      imageWidth,
      imageHeight,
    );
    context.fillStyle = "#f7efde";
    context.fillRect(0, artHeight, width, height - artHeight);

    let y = artHeight + inset * 0.58;
    context.textBaseline = "top";
    if (byline) {
      context.fillStyle = "#6e473d";
      context.font = `600 ${Math.round(width * 0.036)}px Arial`;
      context.fillText(byline, inset, y, textWidth);
      y += width * 0.065;
    }
    context.fillStyle = "#24201b";
    let fontSize = Math.round(width * 0.084);
    let lines: string[];
    do {
      context.font = `${fontSize}px Georgia`;
      lines = wrapHeadline(context, title, textWidth);
      if (lines.length * fontSize * 1.15 <= height - y - inset * 0.55) break;
      fontSize -= 2;
    } while (fontSize > 20);
    lines.forEach((line, index) =>
      context.fillText(line, inset, y + index * fontSize * 1.15, textWidth),
    );
  }, [image, width, height, byline, title]);

  function download() {
    try {
      canvas.current?.toBlob((file) => {
        if (!file) {
          setFailed(true);
          return;
        }
        const href = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = href;
        link.download = "forma-poster.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      });
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="result poster-result">
      <canvas
        ref={canvas}
        width={width}
        height={height}
        hidden={!image}
        role="img"
        aria-label={`Poster: ${title}${byline ? " by " + byline : ""}`}
      />
      {!image && !failed && (
        <p className="poster-loading" role="status">
          Preparing your poster preview…
        </p>
      )}
      {failed && (
        <div className="poster-loading">
          <p role="status">
            {posterExportError} You can still save the original image.
          </p>
          <MediaDownload media={{ type: "image", url, downloadUrl }} />
        </div>
      )}
      {image && (
        <>
          <div className="result-foot">
            <span>{posterFormats[brief.format].label} poster</span>
            <Button
              variant="outline"
              className="small-button"
              disabled={!title}
              onClick={download}
            >
              <Download size={15} /> Download PNG
            </Button>
          </div>
          <details className="poster-edit">
            <summary>
              <PencilLine size={15} /> Edit poster text
            </summary>
            <label>
              Poster text
              <input
                maxLength={posterLimits.headline}
                value={headline}
                onChange={(event) => setHeadline(event.target.value)}
              />
            </label>
            <label>
              Business name
              <input
                maxLength={posterLimits.business}
                value={business}
                onChange={(event) => setBusiness(event.target.value)}
              />
            </label>
          </details>
        </>
      )}
    </div>
  );
}
