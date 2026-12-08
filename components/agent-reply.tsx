import Image from "next/image";
import { CircleAlert, Download, LoaderCircle, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import { PosterResult } from "./poster-result";
import { ClarificationCard } from "./clarification-card";
import { errorMessages } from "@/lib/agent/errors";
import type { AgentAnswer, AgentInput, Snapshot } from "@/lib/agent/types";

type Props = {
  input: AgentInput;
  reply: Snapshot;
  busy: boolean;
  onRetry: () => void;
  onAnswer: (answer: AgentAnswer) => void;
};

export function AgentReply({ input, reply, busy, onRetry, onAnswer }: Props) {
  const posterImage =
    input.poster && reply.media.find((media) => media.type === "image");
  return (
    <div aria-live="polite">
      {reply.status === "waiting" && reply.clarification ? (
        <ClarificationCard
          key={reply.clarification.token}
          request={reply.clarification}
          busy={busy}
          onAnswer={onAnswer}
        />
      ) : reply.status === "failed" ? (
        <div className="feedback">
          <CircleAlert size={19} />
          <div>
            <strong>Generation interrupted</strong>
            <p>{errorMessages[reply.error ?? "generation"]}</p>
            {reply.error === "input_required" && reply.text && (
              <p>{reply.text}</p>
            )}
            {reply.error !== "input_required" &&
              reply.error !== "provider_access" && (
                <Button
                  variant="outline"
                  className="small-button"
                  disabled={busy}
                  onClick={onRetry}
                >
                  <RotateCcw size={14} />
                  Retry
                </Button>
              )}
          </div>
        </div>
      ) : reply.status === "completed" ? (
        <>
          {input.poster && posterImage ? (
            <>
              <p>
                Your poster is ready. You can edit the text before downloading.
              </p>
              <PosterResult
                key={posterImage.url}
                url={posterImage.url}
                brief={input.poster}
              />
            </>
          ) : (
            <>
              {reply.text && <p>{reply.text}</p>}
              {reply.media.map((media) => (
                <div key={media.url} className="result">
                  {media.type === "video" ? (
                    <video
                      src={media.url}
                      controls
                      playsInline
                      preload="metadata"
                      aria-label={input.prompt}
                    />
                  ) : (
                    <Image
                      src={media.url}
                      width={840}
                      height={500}
                      alt={input.prompt}
                      unoptimized
                    />
                  )}
                  <div className="result-foot">
                    <span>
                      {media.type === "image" ? "Image" : "Video"} result
                    </span>
                    <Button asChild variant="outline" className="small-button">
                      <a
                        href={media.url}
                        download
                        target={
                          media.url.startsWith("https://")
                            ? "_blank"
                            : undefined
                        }
                        rel="noreferrer"
                      >
                        <Download size={15} />
                        Download
                      </a>
                    </Button>
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      ) : (
        <div className="feedback">
          <LoaderCircle className="spinner" size={19} />
          <div>
            <strong>
              {reply.status === "queued"
                ? "Request received"
                : input.mode === "auto"
                  ? "Working on your request"
                  : `Preparing your ${input.mode} request`}
            </strong>
            <p>{reply.text}</p>
          </div>
        </div>
      )}
    </div>
  );
}
