import type { MediaType } from "./agent/types";

export type Example = {
  title: string;
  prompt: string;
  mode: MediaType;
  cover: string;
  focus?: "left" | "right";
};

const starterExamples: Example[] = [
  {
    title: "Promote a weekend special",
    prompt:
      "Make a social post for my café’s weekend special. Show a croissant and coffee on a blue counter, and write “Weekend special” in big letters.",
    mode: "image",
    cover: "/studies/weekend-special.webp",
    focus: "left",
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

export const featured: Example = {
  title: "Italian Riviera",
  prompt:
    "Paint a wide view of the Italian coast in gouache. Put a villa and cypress trees on a cliff above a turquoise bay, with red poppies in the foreground. Leave the sky on the left open for a title.",
  mode: "image",
  cover: "/studies/riviera.webp",
  focus: "right",
};

const artwork: Example[] = [
  {
    title: "Citrus perfume",
    prompt:
      "Photograph an amber perfume bottle labelled “Soleil” with a black cap. Surround it with fresh citrus slices and glossy leaves on an orange backdrop in strong afternoon sunlight.",
    mode: "image",
    cover: "/studies/soleil.webp",
  },
  {
    title: "The aviator",
    prompt:
      "Make a playful portrait of a ginger cat in vintage pilot goggles and a red scarf blowing in the wind. Give it a heroic expression against a clear blue sky with fluffy clouds.",
    mode: "image",
    cover: "/studies/aviator.webp",
  },
  {
    title: "Retro café poster",
    prompt:
      "Design a retro poster for Café Flora. Draw a smiling coffee cup in sneakers on pink paper, with “Café Flora” in bold cherry-red script above it.",
    mode: "image",
    cover: "/studies/flora.webp",
  },
  {
    title: "Moonlit escape",
    prompt:
      "Paint a tiny cabin with glowing windows beside a still alpine lake. Show a full moon reflected in the water, snowy peaks and layers of misty pine trees in deep teal.",
    mode: "image",
    cover: "/studies/moonrise.webp",
  },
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
];

export const examples = [...artwork, ...starterExamples, featured];
export const studioExamples = [...starterExamples, ...artwork, featured];
