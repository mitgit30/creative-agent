import type { MediaType } from "./agent/types";

export const examples: {
  title: string;
  prompt: string;
  mode: MediaType;
  cover: string;
}[] = [
  {
    title: "Liquid chrome",
    prompt:
      "Create a chrome knot with soft studio reflections on a powder-blue background.",
    mode: "image",
    cover: "/studies/chrome-knot.jpg",
  },
  {
    title: "Rose passages",
    prompt:
      "Imagine a series of blush-pink architectural arches in the afternoon sun.",
    mode: "image",
    cover: "/studies/rose-arcade.jpg",
  },
  {
    title: "Dune drift",
    prompt:
      "Animate rolling desert dunes under an amber sunset with slow, gentle motion.",
    mode: "video",
    cover: "/studies/dune-drift.jpg",
  },
];
