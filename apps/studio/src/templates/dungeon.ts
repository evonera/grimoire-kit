import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "../lib/assetUrls.ts";
import { siblingAppUrl } from "../lib/urls.ts";
import type { Template } from "./types.ts";

const dungeon: Template = {
  id: "dungeon",
  title: "Exam Dungeon",
  genre: "Quiz crawl",
  scenes: 46,
  description: "A quiz crawl where each room is one question.",
  cover: "covers/dungeon.svg",
  load: async () => {
    const mod = await import("../../../exam-dungeon/story.json");
    return absolutizeAssets(structuredClone(mod.default) as unknown as Story, siblingAppUrl("exam-dungeon"));
  },
};

export default dungeon;
