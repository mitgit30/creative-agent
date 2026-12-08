import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "./ui/button";
import type { AgentAnswer, Clarification } from "@/lib/agent/types";

type Question = Extract<
  Clarification,
  { kind: "clarification" }
>["questions"][number];
type Responses = Extract<AgentAnswer, { kind: "answers" }>["answers"];

export function ClarificationCard({
  request,
  busy,
  onAnswer,
}: {
  request: Clarification;
  busy: boolean;
  onAnswer: (answer: AgentAnswer) => void;
}) {
  const [choices, setChoices] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const questions = request.kind === "clarification" ? request.questions : [];
  const answers: Responses = questions.map((question) => ({
    question_id: question.id,
    selected_option_ids: choices[question.id] ?? [],
    text: notes[question.id]?.trim() || undefined,
  }));
  const complete =
    answers.length > 0 &&
    answers.every((answer) => answer.selected_option_ids.length || answer.text);

  function toggle(question: Question, id: string) {
    const selected = choices[question.id] ?? [];
    const next = selected.includes(id)
      ? selected.filter((option) => option !== id)
      : question.multiple
        ? [...selected, id]
        : [id];
    setChoices({ ...choices, [question.id]: next });
  }

  if (request.kind === "approval") {
    return (
      <div className="poster-brief">
        <h2>Ready to create?</h2>
        {request.prompt && (
          <p className="clarification-intro">{request.prompt}</p>
        )}
        <div className="poster-actions">
          {request.choices.includes("reject") && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => onAnswer({ kind: "approval", decision: "reject" })}
            >
              Cancel generation
            </Button>
          )}
          {request.choices.includes("approve") && (
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                onAnswer({ kind: "approval", decision: "approve" })
              }
            >
              Generate
            </Button>
          )}
        </div>
      </div>
    );
  }
  return (
    <form
      className="poster-brief"
      onSubmit={(event) => {
        event.preventDefault();
        if (complete && !busy) onAnswer({ kind: "answers", answers });
      }}
    >
      <h2>Let’s get the details right</h2>
      {request.prompt &&
        !questions.some((question) => question.text === request.prompt) && (
          <p className="clarification-intro">{request.prompt}</p>
        )}
      {questions.map((question) => (
        <fieldset className="poster-formats" key={question.id}>
          <legend>{question.text}</legend>
          {question.options.map((option) => {
            const selected = choices[question.id]?.includes(option.id) ?? false;
            return (
              <Button
                key={option.id}
                type="button"
                variant="outline"
                className="poster-format"
                aria-pressed={selected}
                title={option.description}
                onClick={() => toggle(question, option.id)}
              >
                {option.label} {selected && <Check size={14} />}
              </Button>
            );
          })}
          {question.allow_text && (
            <label className="clarification-note">
              {question.options.length
                ? "Or add your own answer"
                : "Your answer"}
              <input
                type="text"
                maxLength={300}
                value={notes[question.id] ?? ""}
                onChange={(event) =>
                  setNotes({ ...notes, [question.id]: event.target.value })
                }
              />
            </label>
          )}
        </fieldset>
      ))}
      <div className="poster-actions">
        <Button type="submit" disabled={!complete || busy}>
          Continue
        </Button>
      </div>
    </form>
  );
}
