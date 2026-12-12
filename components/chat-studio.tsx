"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  WandSparkles,
  Film,
  Image as ImageIcon,
  Plus,
  PanelsTopLeft,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { StudioMark } from "./studio-mark";
import { APP_NAME } from "@/lib/config";
import type { Example } from "@/lib/examples";
import { ExampleGallery } from "./example-gallery";
import {
  initialSnapshot,
  type AgentInput,
  type OutputMode,
  type Snapshot,
} from "@/lib/agent/types";
import { AgentReply } from "./agent-reply";
import { PosterBrief } from "./poster-brief";
import type { PosterBrief as Brief } from "@/lib/poster";
import { streamReply } from "@/lib/agent/client";

type Turn = { input: AgentInput; reply: Snapshot };
type EditTarget = { token: string; url: string; continuation?: string };

function newRequestId() {
  // getRandomValues is also available over HTTP when testing on a phone over Wi-Fi.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export default function ChatStudio({
  initialStudy,
  live,
}: {
  initialStudy?: Example;
  live: boolean;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [prompt, setPrompt] = useState(initialStudy?.prompt ?? "");
  const defaultMode = live ? "auto" : "image";
  const [mode, setMode] = useState<OutputMode>(
    initialStudy?.mode ?? defaultMode,
  );
  const [busy, setBusy] = useState(false);
  const [posterPrompt, setPosterPrompt] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [showVideoNotice, setShowVideoNotice] = useState(false);
  const videoNoticeTimer = useRef<number | undefined>(undefined);
  const submitting = useRef(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const empty = turns.length === 0 && !posterPrompt;
  const waitingForAnswer = turns.some(
    ({ reply }) => reply.status === "waiting",
  );

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns, posterPrompt]);

  useEffect(() => () => window.clearTimeout(videoNoticeTimer.current), []);

  function notifyVideoUnavailable() {
    setShowVideoNotice(true);
    window.clearTimeout(videoNoticeTimer.current);
    videoNoticeTimer.current = window.setTimeout(
      () => setShowVideoNotice(false),
      2500,
    );
  }

  function submitPrompt() {
    const request = prompt.trim();
    if (!request || submitting.current || waitingForAnswer) return;
    void generate();
  }

  async function generate(retry?: AgentInput, poster?: Brief) {
    const request = poster ? posterPrompt : prompt.trim();
    if (submitting.current || (!retry && !request)) return;
    const input = retry ?? {
      prompt: request ?? "",
      mode: poster || editTarget ? "image" : mode,
      poster,
      editSource: editTarget?.token,
      conversationId: turns[0]?.input.conversationId ?? newRequestId(),
      responseId: newRequestId(),
      continuation: editTarget
        ? editTarget.continuation
        : turns.findLast(({ reply }) => reply.continuation)?.reply.continuation,
    };
    submitting.current = true;
    setBusy(true);
    const initial = initialSnapshot(input);
    function update(reply: Snapshot) {
      setTurns((previous) =>
        previous.map((turn) =>
          turn.input.responseId === input.responseId ? { input, reply } : turn,
        ),
      );
    }
    if (retry) update(initial);
    else {
      setTurns((previous) => [...previous, { input, reply: initial }]);
      setPrompt("");
      setPosterPrompt(null);
      setEditTarget(null);
    }
    try {
      const error = await streamReply(input, update);
      if (error) update({ ...initial, status: "failed", text: "", error });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function newChat() {
    setTurns([]);
    setPrompt("");
    setPosterPrompt(null);
    setEditTarget(null);
    setMode(defaultMode);
    textarea.current?.focus();
  }

  return (
    <div className="studio">
      <header className="topbar">
        <div className="bar-inner">
          <div className="identity">
            <Link href="/" aria-label={APP_NAME + " home"} className="identity">
              <span className="brand-mark">
                <StudioMark />
              </span>
              <span className="wordmark">{APP_NAME}</span>
            </Link>
            <span className="bar-divider" />
            <span className="studio-label">Creative studio</span>
          </div>
          <div className="header-actions">
            {!live && (
              <span className="mock">
                <i /> Mock mode
              </span>
            )}
            <Button
              variant="outline"
              className="new-chat"
              onClick={newChat}
              disabled={busy}
            >
              <Plus size={15} />
              New chat
            </Button>
          </div>
        </div>
      </header>
      <main className={empty ? "workspace welcome" : "workspace chatting"}>
        {empty ? (
          <div className="intro">
            <h1>What would you like to create?</h1>
          </div>
        ) : (
          <>
            <h1 className="sr-only">Creative studio conversation</h1>
            <section className="thread" aria-label="Chat thread">
              {turns.map(({ input, reply }) => (
                <article key={input.responseId}>
                  <div className="user-message">{input.prompt}</div>
                  <div className="agent-name">
                    <StudioMark size={20} />
                    {APP_NAME}
                  </div>
                  <AgentReply
                    input={input}
                    reply={reply}
                    busy={busy}
                    canEdit={!busy && !waitingForAnswer && !posterPrompt}
                    onEdit={(media) => {
                      if (!media.editToken) return;
                      setEditTarget({
                        token: media.editToken,
                        url: media.url,
                        continuation: reply.continuation,
                      });
                      textarea.current?.focus();
                    }}
                    onAnswer={(answer) => {
                      if (!reply.clarification) return;
                      void generate({
                        ...input,
                        attemptId: newRequestId(),
                        submission: {
                          token: reply.clarification.token,
                          answer,
                        },
                      });
                    }}
                    onRetry={() =>
                      generate(
                        reply.error === "generation"
                          ? {
                              ...input,
                              submission: undefined,
                              attemptId: newRequestId(),
                            }
                          : input,
                      )
                    }
                  />
                </article>
              ))}
              {posterPrompt && (
                <article>
                  <div className="user-message">{posterPrompt}</div>
                  <div className="agent-name">
                    <StudioMark size={20} />
                    {APP_NAME}
                  </div>
                  <PosterBrief
                    onCreate={(brief) => void generate(undefined, brief)}
                    onBack={() => {
                      setPrompt(posterPrompt);
                      setPosterPrompt(null);
                      requestAnimationFrame(() => textarea.current?.focus());
                    }}
                  />
                </article>
              )}
              <div ref={end} className="thread-end" />
            </section>
          </>
        )}
        {!posterPrompt && !waitingForAnswer && (
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              submitPrompt();
            }}
          >
            {editTarget && (
              <div className="edit-attachment">
                <Image
                  src={editTarget.url}
                  width={40}
                  height={40}
                  alt=""
                  unoptimized
                />
                <span>Editing selected image</span>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Remove image from edit"
                  onClick={() => setEditTarget(null)}
                >
                  <X size={16} aria-hidden="true" />
                </Button>
              </div>
            )}
            <textarea
              ref={textarea}
              aria-label="Creative prompt"
              placeholder={
                editTarget
                  ? "What would you like to change?"
                  : "Describe your image…"
              }
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={2000}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  submitPrompt();
                }
              }}
            />
            <div className="composer-tools">
              {!editTarget && (
                <div
                  className="mode-switch"
                  role="group"
                  aria-label="Output format"
                >
                  {(live
                    ? (["auto", "image"] as const)
                    : (["image"] as const)
                  ).map((item) => (
                    <button
                      type="button"
                      key={item}
                      aria-pressed={mode === item}
                      onClick={() => setMode(item)}
                    >
                      {item === "auto" ? (
                        <WandSparkles size={15} />
                      ) : (
                        <ImageIcon size={15} />
                      )}{" "}
                      {item === "auto" ? "Auto" : "Image"}
                    </button>
                  ))}
                  <button type="button" onClick={notifyVideoUnavailable}>
                    <Film size={15} aria-hidden="true" />
                    Video
                  </button>
                  <div role="status" className="mode-notice">
                    {showVideoNotice && <span>Video is unavailable.</span>}
                  </div>
                </div>
              )}
              {empty && (
                <Button
                  type="button"
                  variant="ghost"
                  className="small-button poster-starter"
                  onClick={() => {
                    if (submitting.current) return;
                    setPosterPrompt(
                      prompt.trim() || "Create artwork for my shop poster.",
                    );
                    setPrompt("");
                  }}
                >
                  <PanelsTopLeft size={15} /> Create an editable poster
                </Button>
              )}
              <Button
                className="send"
                type="submit"
                aria-label="Send prompt"
                disabled={busy || !prompt.trim()}
              >
                <ArrowUp size={21} />
              </Button>
            </div>
          </form>
        )}
        {empty && (
          <ExampleGallery
            onPick={(item) => {
              setPrompt(item.prompt);
              setMode(item.mode);
              textarea.current?.focus();
            }}
          />
        )}
      </main>
    </div>
  );
}
