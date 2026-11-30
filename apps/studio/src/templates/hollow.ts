import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "@/lib/assetUrls";
import { DEPLOYED } from "@/lib/urls";
import type { Template } from "./types";

const hollow: Template = {
  id: "hollow",
  title: "The Hollow",
  description: "A five-minute horror story with seven endings and painted backdrops.",
  cover: "covers/hollow.svg",
  load: async () => {
    const mod = await import("../../../the-hollow/story.json");
    return absolutizeAssets(structuredClone(mod.default) as unknown as Story, DEPLOYED.hollow);
  },
};

export default hollow;
