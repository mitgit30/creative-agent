import ChatStudio from "@/components/chat-studio";
import { Suspense } from "react";
import { examples } from "@/lib/examples";
import { providerName } from "@/lib/agent/env";

async function StudioWithPrompt({ searchParams }: PageProps<"/studio">) {
  const { study } = await searchParams;
  const initialStudy = examples.find(
    (item) => item.mode === "image" && item.title === study,
  );
  return (
    <ChatStudio
      key={initialStudy?.title ?? "blank"}
      live={providerName() === "fal"}
      initialStudy={initialStudy}
    />
  );
}

export default function StudioPage(props: PageProps<"/studio">) {
  return (
    <Suspense fallback={<p className="p-6">Opening studio…</p>}>
      <StudioWithPrompt {...props} />
    </Suspense>
  );
}
