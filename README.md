# Forma

Forma is a chat-based studio for creating and editing images in everyday language. Describe an invitation, a product photo, a wallpaper, or another idea, then refine the result in the same conversation.

## Version 1

- Image generation with the fal Agent SDK. When a missing detail affects the result, the agent asks short questions with clickable choices or a text answer.
- Streaming progress, image previews, downloads, and same-chat editing of a selected result.
- Editable poster text. Forma adds the wording in the browser so a name, date, or headline can change without another generation.
- Plain-language failure messages and retry for interrupted generations.

## Version 2

1. **Photo uploads** let users start from their own photos, artwork, or product shots.
2. **Saved conversations and refresh recovery** let users reopen earlier work and return to a generation after leaving the page.
3. **Short video generation** lets users turn an idea or an existing image into a clip.

## Design focus

Café, bakery, and small-shop owners were the first audience I designed for. Someone asking for an image for their bakery might need a window poster, an Instagram post, or a product photo. That use case shaped the guided flow. Forma asks for the missing detail when it would change the result and carries the same approach into personal, creative, and professional requests.

## Run locally

Use Node.js 20.9 or later and npm. From the repository root, install the locked dependencies.

```bash
npm ci
```

For live image generation, create `.env.local` in the repository root. Use your fal **AGENT** preset key for `FAL_KEY`.

```dotenv
AGENT_PROVIDER=fal
FAL_KEY=your_fal_agent_preset_key
FAL_DEFAULT_IMAGE_MODEL=fal-ai/flux/schnell
```

| Variable | Purpose |
| --- | --- |
| `AGENT_PROVIDER` | Set to `fal` for live generation. Defaults to `mock`, which returns local sample images without credentials. |
| `FAL_KEY` | Required in live mode. The server uses it to call the fal Agent SDK. |
| `FAL_DEFAULT_IMAGE_MODEL` | Optional. Defaults to `fal-ai/flux/schnell`. |
| `FAL_BUSINESS_SKILL_ENABLED` | Optional. Defaults to `false`. To enable the local-business visual guide, run `npm run setup:fal-skill` with your key, then set this to `true`. |

```bash
npm run dev
```

Open [Forma locally](http://localhost:3000). For the offline provider, omit `.env.local` or set `AGENT_PROVIDER=mock`. Restart the server after changing environment variables. Live generations use the credits associated with your fal key.

## Using Forma

1. Select **Start creating** and describe an image. Try “Make a tall phone wallpaper with sand dunes at sunset” for a specific brief, or “Make an image for my bakery” to see how the live agent may ask what the image is for.
2. Once the image appears, open the preview or select **Download**. Select **Edit image** on any generated result and describe what to change. Forma keeps the original and the new version in the thread.
3. Use **Create an editable poster** when you want to control the wording yourself. Update the text in the result and download a PNG.

The chat lives in memory. Refreshing the page or starting a new chat clears the thread. **Video** is marked unavailable in the composer for V1.

## Implementation

- Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui components power the web app.
- The browser sends a request to [`/api/chat`](app/api/chat/route.ts). The server keeps the fal key private and streams full snapshots over server-sent events. The [chat UI](components/chat-studio.tsx) replaces the matching reply as each snapshot arrives.
- Both providers implement the same [`AgentProvider` contract](lib/agent/types.ts). The [fal adapter](lib/agent/fal.ts) resumes clarification in the same conversation, turns tool events into readable activity, and passes the selected image artifact to Nano Banana Edit.
- [Model routing](lib/agent/image-routing.ts) defaults to FLUX Schnell. The agent can choose GPT Image 2 at low quality for precise text or layout, or Nano Banana 2 at 1K for a more involved composition. Editable poster backgrounds use the default model because Forma places the lettering separately.

## Checks

Run `npm run lint` and `npm run build`. With `AGENT_PROVIDER=mock`, use `[fail]`, `[timeout]`, or `[bad-prompt]` to exercise the error states without using credits.
