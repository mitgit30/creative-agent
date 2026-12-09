import type { MediaType } from "./agent/types";

type Example = {
  title: string;
  prompt: string;
  mode: MediaType;
  cover: string;
};

export const starterExamples: Example[] = [
  {
    title: "Promote a weekend special",
    prompt:
      "Make a social post for my café’s weekend special. Show a croissant and coffee on a blue counter, and write “Weekend special” in big letters.",
    mode: "image",
    cover: "/studies/weekend-special.webp",
  },
  {
    title: "Make an invitation",
    prompt:
      "Make a birthday invitation I can share with friends. Use lilac and sage green with a few confetti details. Write “You’re invited!” and “Birthday celebration”.",
    mode: "image",
    cover: "/studies/birthday-invitation.webp",
  },
  {
    title: "Create a phone wallpaper",
    prompt:
      "Make a tall phone wallpaper with calm sand dunes at sunset. Leave some clear sky at the top for the clock.",
    mode: "image",
    cover: "/studies/phone-wallpaper.webp",
  },
];

export const examples: Example[] = [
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
