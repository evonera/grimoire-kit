import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "@/lib/assetUrls";
import { DEPLOYED } from "@/lib/urls";
import type { Template } from "./types";

const dungeon: Template = {
  id: "dungeon",
  title: "Exam Dungeon",
  description: "A quiz crawl where each room is one question.",
  cover: "covers/dungeon.svg",
  load: async () => {
    const mod = await import("../../../exam-dungeon/story.json");
    return absolutizeAssets(structuredClone(mod.default) as unknown as Story, DEPLOYED.dungeon);
  },
};

export default dungeon;
