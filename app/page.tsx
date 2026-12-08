import Link from "next/link";
import { ArrowUpRight, Aperture } from "lucide-react";
import { StudioMark } from "@/components/studio-mark";
import { SampleViewer } from "@/components/sample-viewer";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import "./home.css";

export default function Home() {
  return (
    <div className="landing">
      <header className="landing-bar">
        <Link href="/" className="home-brand" aria-label={APP_NAME + " home"}>
          <StudioMark size={34} />
          {APP_NAME}
        </Link>
        <nav aria-label="Main navigation">
          <a href="#studies" className="studies-link">
            <Aperture size={16} /> Studio studies
          </a>
          <Button asChild variant="outline" className="open-studio">
            <Link href="/studio">
              Open studio <ArrowUpRight size={16} />
            </Link>
          </Button>
        </nav>
      </header>
      <main>
        <SampleViewer />
      </main>
    </div>
  );
}
