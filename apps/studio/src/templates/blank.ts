import { blankStory } from "../lib/ops.ts";
import type { Template } from "./types.ts";

const blank: Template = {
  id: "blank",
  title: "Blank",
  genre: "Starter",
  scenes: 4,
  description: "Four scenes, one choice, two endings. The smallest story to start from.",
  cover: "covers/blank.svg",
  load: async () => blankStory(),
};

export default blank;
