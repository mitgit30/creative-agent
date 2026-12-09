# Creative agent take-home

## Run locally

From this directory, run `npm ci` and `npm run dev`. Open http://localhost:3000. The app defaults to the mock provider and works without credentials.

For live generation, add these settings to `.env.local` and restart Next.js.

```dotenv
AGENT_PROVIDER=fal
FAL_KEY=your_fal_agent_preset_key
FAL_DEFAULT_IMAGE_MODEL=fal-ai/flux/schnell
```

`FAL_DEFAULT_IMAGE_MODEL` defaults to FLUX Schnell and accepts the five text-to-image endpoints from the assignment. Forma tells the agent to use this model for ordinary images and to choose after any clarification whether exact lettering warrants GPT Image 2 at low quality or detailed product composition warrants Nano Banana 2 at 1K. The SDK settings clear inherited model preferences for routed requests, specify low quality for GPT Image 2, and pin the configured model for editable poster backgrounds.

To use Forma’s local-business visual guide, run `npm run setup:fal-skill` once with your AGENT key, then set `FAL_BUSINESS_SKILL_ENABLED=true` in `.env.local` and restart Next.js. The setup command installs the checked-in skill in your fal account. It does not generate an image or overwrite an existing skill. Chat requests activate it by name.

The key stays on the server. Use an **AGENT** preset key. In live mode, leave the format set to **Auto** to let fal choose from your request, or select **Image** or **Video** to specify it. Follow-up prompts use the same fal conversation when it is available. Keep the live demo local or behind access controls since generations can incur charges. A refresh clears this browser's chat.

## Try the conversation

In live mode, start with “Make an image for my bakery.” If fal needs more information, Forma shows its questions as selectable choices and short text fields. Each answer resumes the same request. Once the goal is clear, generation starts automatically.

The **Activity** section shows user-facing steps from fal tool events and operations when the runtime provides them.

To revise a generated image in V1, select **Edit image** on its result card and describe the change. The selected image stays attached to the next turn, and the edit appears alongside the original. Live mode uses the fal Agent's image artifact as the edit reference. Reference uploads from a device are a V2 feature.

Typed poster requests go through the same live agent as photo requests. The agent asks for clarification when a missing detail affects the result. To place and edit exact wording yourself, choose **Create an editable poster**, enter a business name or poster text, and select **Create poster**. Forma adds that text in the browser, where you can edit it and download a PNG without another generation.

Select a starting point to fill the composer, edit the prompt, and press Enter. Shift+Enter inserts a line break. The Image and Video controls choose the output format. The mock returns a local sample after three progress updates. Both media types can be downloaded.

| Include in a prompt | Result |
| --- | --- |
| `[fail]` | Generation failure |
| `[timeout]` | Simulated timeout |
| `[bad-prompt]` | Prompt validation failure |

To test a recoverable network error, take the browser offline after loading the page, send a prompt, reconnect, and click Retry. Retry reruns the original prompt in the same message. Special error keywords deliberately fail on every attempt. A refresh or New chat clears the conversation.

## Review the code

- `lib/config.ts` defines the app name.
- `lib/agent/types.ts` defines the provider contract and full response snapshot.
- `lib/agent/provider.ts` selects the provider and contains the mock implementation.
- `lib/agent/fal.ts` adapts fal Agent SDK snapshots and media to the existing chat stream.
- `next.config.ts` checks provider configuration before the server starts.
- `app/api/chat/route.ts` validates the request and encodes each snapshot as one SSE event.
- `lib/agent/client.ts` reads the POST response stream and buffers partial events.
- `components/chat-studio.tsx` owns the conversation in React state and replaces the matching reply on each event. `components/agent-reply.tsx` renders its current state.
- `lib/agent/errors.ts` contains all user-facing generation error messages.

Run `npm run lint` and `npm run build` to check the project.
