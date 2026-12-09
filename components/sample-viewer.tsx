"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Image as ImageIcon,
  MessageSquareQuote,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { Button } from "./ui/button";
import { examples } from "@/lib/examples";

const imageExamples = examples.filter((item) => item.mode === "image");

export function SampleViewer() {
  const [selected, setSelected] = useState("Liquid chrome");
  const sample = imageExamples.find((item) => item.title === selected)!;
  return (
    <Tabs.Root value={selected} onValueChange={setSelected}>
      <section className="home-poster" aria-label="Creative studio">
        <div className="poster-copy">
          <h1>
            Turn an idea <span>into an image.</span>
          </h1>
          <p>
            Describe a photo, poster, or invitation in your own words. Forma
            asks for details when it needs them and creates your image in chat.
          </p>
          <div className="hero-actions">
            <Button asChild className="hero-cta">
              <Link href="/studio">
                Start creating <ArrowRight size={18} />
              </Link>
            </Button>
            <Button asChild variant="outline" className="hero-examples">
              <a href="#studies">See examples</a>
            </Button>
          </div>
        </div>
        <figure className="poster-frame">
          <Image
            className="poster-art"
            src={sample.cover}
            alt={sample.prompt}
            fill
            loading="eager"
            sizes="(max-width: 700px) calc(100vw - 32px), (max-width: 1280px) 45vw, 580px"
          />
          <figcaption className="poster-credit">
            <ImageIcon size={15} aria-hidden="true" />
            {sample.title}
          </figcaption>
        </figure>
      </section>
      <section id="studies" className="study-desk">
        <div className="study-heading">
          <h2>Try an example</h2>
        </div>
        <Tabs.List className="study-list" aria-label="Select an example image">
          {imageExamples.map((item) => (
            <Tabs.Trigger
              value={item.title}
              key={item.title}
              className="study-tab"
            >
              <Image src={item.cover} width={78} height={58} alt="" />
              <span>
                <strong>{item.title}</strong>
              </span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {imageExamples.map((item) => (
          <Tabs.Content
            value={item.title}
            key={item.title}
            className="study-panel"
          >
            <MessageSquareQuote size={20} aria-hidden="true" />
            <p>{item.prompt}</p>
            <Button variant="outline" asChild className="try-prompt">
              <Link
                href={{ pathname: "/studio", query: { study: item.title } }}
              >
                Try this prompt <ArrowUpRight size={15} />
              </Link>
            </Button>
          </Tabs.Content>
        ))}
      </section>
    </Tabs.Root>
  );
}
