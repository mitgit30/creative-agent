import { Check, Image as ImageIcon, Printer, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import {
  posterDefaults,
  posterFormats,
  posterLimits,
  type PosterBrief as Brief,
  type PosterFormat,
} from "@/lib/poster";

const formatIcons = { post: ImageIcon, story: Smartphone, print: Printer };

export function PosterBrief({
  prompt,
  onCreate,
  onBack,
}: {
  prompt: string;
  onCreate: (brief: Brief) => void;
  onBack: () => void;
}) {
  const [brief, setBrief] = useState(() => posterDefaults(prompt));

  return (
    <form
      className="poster-brief"
      onSubmit={(event) => {
        event.preventDefault();
        if (brief.headline.trim())
          onCreate({
            ...brief,
            business: brief.business.trim(),
            headline: brief.headline.trim(),
          });
      }}
    >
      <h2>Let’s set up your poster</h2>
      <fieldset className="poster-formats">
        <legend>Where will you share it?</legend>
        {(Object.keys(posterFormats) as PosterFormat[]).map((format) => {
          const Icon = formatIcons[format];
          return (
            <Button
              key={format}
              type="button"
              variant="outline"
              className="poster-format"
              aria-pressed={brief.format === format}
              onClick={() => setBrief({ ...brief, format })}
            >
              <Icon size={16} /> {posterFormats[format].label}
              {brief.format === format && <Check size={14} />}
            </Button>
          );
        })}
      </fieldset>
      <label>
        Headline or offer
        <input
          autoComplete="off"
          required
          maxLength={posterLimits.headline}
          placeholder="20% off all cakes this weekend"
          value={brief.headline}
          onChange={(event) =>
            setBrief({ ...brief, headline: event.target.value })
          }
        />
      </label>
      <label>
        Business name <small>optional</small>
        <input
          autoComplete="organization"
          maxLength={posterLimits.business}
          placeholder="The Cake Corner"
          value={brief.business}
          onChange={(event) =>
            setBrief({ ...brief, business: event.target.value })
          }
        />
      </label>
      <div className="poster-actions">
        <Button type="button" variant="ghost" onClick={onBack}>
          Edit request
        </Button>
        <Button type="submit" disabled={!brief.headline.trim()}>
          Create poster
        </Button>
      </div>
    </form>
  );
}
