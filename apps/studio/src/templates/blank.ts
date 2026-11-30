import { blankStory } from "@/lib/ops";
import type { Template } from "./types";

const blank: Template = {
  id: "blank",
  title: "Blank",
  description: "Four scenes, one choice, two endings. The same starter as create-app.",
  cover: "covers/blank.svg",
  load: async () => blankStory(),
};

export default blank;
