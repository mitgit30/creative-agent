import Image from "next/image";
import {
  Activity,
  Check,
  CircleAlert,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";
import { Button } from "./ui/button";
import { PosterResult } from "./poster-result";
import { MediaDownload } from "./media-download";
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

const activityStatus = {
  queued: "Queued",
  running: "In progress",
  completed: "Done",
  failed: "Interrupted",
  cancelled: "Cancelled",
};

function ActivityDetails({ reply }: { reply: Snapshot }) {
  if (!reply.activity?.length && !reply.businessSkillActive) return null;
  return (
    <details className="agent-activity" open={reply.status === "running"}>
      <summary>
        <Activity size={15} /> Activity
      </summary>
      {reply.businessSkillActive && <p>Local business visual guide active</p>}
      {Boolean(reply.activity?.length) && (
        <ul aria-label="Generation steps">
          {reply.activity?.map((step) => (
            <li key={step.label}>
              {step.status === "completed" && (
                <Check size={14} aria-hidden="true" />
              )}
              <span>{step.label}</span>
              <small>{activityStatus[step.status]}</small>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

export function AgentReply({ input, reply, busy, onRetry, onAnswer }: Props) {
  const posterImage =
    input.poster && reply.media.find((media) => media.type === "image");
  return (
    <div aria-live="polite">
      <ActivityDetails reply={reply} />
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
                downloadUrl={posterImage.downloadUrl}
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
                    <MediaDownload media={media} />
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
