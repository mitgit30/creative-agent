"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  WandSparkles,
  Film,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  PanelsTopLeft,
  Sparkles,
} from "lucide-react";
import { Button } from "./ui/button";
import { StudioMark } from "./studio-mark";
import { APP_NAME } from "@/lib/config";
import { examples } from "@/lib/examples";
import {
  initialSnapshot,
  type AgentInput,
  type OutputMode,
  type Snapshot,
} from "@/lib/agent/types";
import { AgentReply } from "./agent-reply";
import { PosterBrief } from "./poster-brief";
import { wantsPoster, type PosterBrief as Brief } from "@/lib/poster";
import { streamReply } from "@/lib/agent/client";

type Turn = { input: AgentInput; reply: Snapshot };

export default function ChatStudio({
  initialStudy,
  live,
}: {
  initialStudy?: (typeof examples)[number];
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

  function submitPrompt() {
    const request = prompt.trim();
    if (!request || submitting.current || waitingForAnswer) return;
    const posterRequest = live
      ? /\b(poster|flyer|leaflet)\b/i.test(request)
      : wantsPoster(request);
    if (mode !== "video" && posterRequest) {
      setPosterPrompt(request);
      setPrompt("");
      return;
    }
    void generate();
  }

  async function generate(retry?: AgentInput, poster?: Brief) {
    const request = poster ? posterPrompt : prompt.trim();
    if (submitting.current || (!retry && !request)) return;
    const input = retry ?? {
      prompt: request ?? "",
      mode: poster ? "image" : mode,
      poster,
      conversationId: turns[0]?.input.conversationId ?? crypto.randomUUID(),
      responseId: crypto.randomUUID(),
      continuation: turns.findLast(({ reply }) => reply.continuation)?.reply
        .continuation,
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
            <span className="mock">
              <i />
              {live ? "Live generation" : "Mock mode"}
            </span>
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
            <h1>What will you create?</h1>
            <p>Describe an idea and bring it to life as an image or video.</p>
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
                    onAnswer={(answer) => {
                      if (!reply.clarification) return;
                      void generate({
                        ...input,
                        attemptId: crypto.randomUUID(),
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
                              attemptId: crypto.randomUUID(),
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
                    prompt={posterPrompt}
                    onCreate={(brief) => void generate(undefined, brief)}
                    onBack={() => {
                      setPrompt(posterPrompt);
                      setPosterPrompt(null);
                      requestAnimationFrame(() => textarea.current?.focus());
                    }}
                  />
                </article>
              )}
              <div ref={end} />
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
            <textarea
              ref={textarea}
              aria-label="Creative prompt"
              placeholder="Describe what you want to create…"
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
              <div
                className="mode-switch"
                role="group"
                aria-label="Output format"
              >
                {(live
                  ? (["auto", "image", "video"] as const)
                  : (["image", "video"] as const)
                ).map((item) => (
                  <button
                    type="button"
                    key={item}
                    aria-pressed={mode === item}
                    onClick={() => setMode(item)}
                  >
                    {item === "auto" ? (
                      <WandSparkles size={15} />
                    ) : item === "image" ? (
                      <ImageIcon size={15} />
                    ) : (
                      <Film size={15} />
                    )}{" "}
                    {item === "auto"
                      ? "Auto"
                      : item === "image"
                        ? "Image"
                        : "Video"}
                  </button>
                ))}
              </div>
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
          <section className="examples">
            <div className="section-title">
              <Sparkles size={17} />
              <h2>Try a starting point</h2>
              <Button
                type="button"
                variant="outline"
                className="small-button poster-starter"
                onClick={() => {
                  if (submitting.current) return;
                  setPosterPrompt(
                    prompt.trim() || "Make a promotional poster for my shop.",
                  );
                  setPrompt("");
                }}
              >
                <PanelsTopLeft size={15} /> Make a shop poster
              </Button>
            </div>
            <div className="gallery">
              {examples.map((example) => (
                <button
                  className="example"
                  key={example.title}
                  onClick={() => {
                    setPrompt(example.prompt);
                    setMode(example.mode);
                    textarea.current?.focus();
                  }}
                >
                  <div className="preview">
                    <Image
                      src={example.cover}
                      width={840}
                      height={500}
                      sizes="(max-width: 620px) 34vw, 282px"
                      alt=""
                    />
                    <span className="media-tag">
                      {example.mode === "image" ? (
                        <ImageIcon size={12} />
                      ) : (
                        <Film size={12} />
                      )}{" "}
                      {example.mode === "image" ? "Image" : "Video"}
                    </span>
                  </div>
                  <div className="caption">
                    {example.title}
                    <ArrowUpRight size={17} />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
      <footer>
        <MessageSquare size={13} />
        This chat lasts until you refresh.
      </footer>
    </div>
  );
}
