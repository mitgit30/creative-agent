import { Check, Image as ImageIcon, Printer, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import {
  posterFormats,
  posterLimits,
  type PosterBrief as Brief,
  type PosterFormat,
} from "@/lib/poster";

const formatIcons = { post: ImageIcon, story: Smartphone, print: Printer };

export function PosterBrief({
  onCreate,
  onBack,
}: {
  onCreate: (brief: Brief) => void;
  onBack: () => void;
}) {
  const [brief, setBrief] = useState<Brief>({
    format: "post",
    business: "",
    headline: "",
  });
  const hasText = Boolean(brief.business.trim() || brief.headline.trim());

  return (
    <form
      className="poster-brief"
      onSubmit={(event) => {
        event.preventDefault();
        if (hasText)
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
        Poster text <small>optional if you enter a business name</small>
        <input
          autoComplete="off"
          maxLength={posterLimits.headline}
          placeholder="Custom cakes baked to order"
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
        <Button type="submit" disabled={!hasText}>
          Create poster
        </Button>
      </div>
    </form>
  );
}
