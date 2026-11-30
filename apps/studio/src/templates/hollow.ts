import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "../lib/assetUrls.ts";
import { siblingAppUrl } from "../lib/urls.ts";
import type { Template } from "./types.ts";

const hollow: Template = {
  id: "hollow",
  title: "The Hollow",
  genre: "Horror",
  scenes: 27,
  description: "A five-minute horror story with seven endings and painted backdrops.",
  cover: "covers/hollow.svg",
  load: async () => {
    const mod = await import("../../../the-hollow/story.json");
    return absolutizeAssets(structuredClone(mod.default) as unknown as Story, siblingAppUrl("the-hollow"));
  },
};

export default hollow;
