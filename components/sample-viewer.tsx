"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Film,
  Image as ImageIcon,
  MessageSquareQuote,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { Button } from "./ui/button";
import { examples } from "@/lib/examples";

export function SampleViewer() {
  const [selected, setSelected] = useState("Rose passages");
  const sample = examples.find((item) => item.title === selected)!;
  return (
    <Tabs.Root value={selected} onValueChange={setSelected}>
      <section className="home-poster" aria-label="Creative studio">
        <Image
          className="poster-art"
          src={sample.cover}
          alt={sample.prompt}
          fill
          preload
          sizes="100vw"
        />
        <div className="poster-copy">
          <h1>Make a scene.</h1>
          <p>
            Turn a few words into an image or a moving picture in your own
            creative chat.
          </p>
          <Button asChild className="hero-cta">
            <Link href="/studio">
              Start creating <ArrowRight size={18} />
            </Link>
          </Button>
        </div>
        <div className="poster-credit">
          {sample.mode === "video" ? (
            <Film size={15} />
          ) : (
            <ImageIcon size={15} />
          )}{" "}
          {sample.title}
        </div>
      </section>
      <section id="studies" className="study-desk">
        <div className="study-heading">
          <h2>Studio studies</h2>
          <span>Explore the demo samples</span>
        </div>
        <Tabs.List className="study-list" aria-label="Select a studio study">
          {examples.map((item) => (
            <Tabs.Trigger
              value={item.title}
              key={item.title}
              className="study-tab"
            >
              <Image src={item.cover} width={78} height={58} alt="" />
              <span>
                <strong>{item.title}</strong>
                <small>
                  {item.mode === "video" ? (
                    <Film size={12} />
                  ) : (
                    <ImageIcon size={12} />
                  )}{" "}
                  {item.mode === "video" ? "Motion study" : "Still image"}
                </small>
              </span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {examples.map((item) => (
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
            {item.mode === "video" && (
              <video
                className="study-film"
                src="/studies/dune-drift.webm"
                controls
                playsInline
                preload="metadata"
                poster={item.cover}
                aria-label="Dune drift animation"
              />
            )}
          </Tabs.Content>
        ))}
      </section>
    </Tabs.Root>
  );
}
