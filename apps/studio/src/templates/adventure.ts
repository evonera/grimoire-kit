import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "../lib/assetUrls.ts";
import { siblingAppUrl } from "../lib/urls.ts";
import type { Template } from "./types.ts";

/** A hub with four places to explore, a key item and a locked way out. */
const story = (): Story => ({
  meta: {
    title: "The Sunken Keep",
    author: "[Your name]",
    description: "[One line about the quest, e.g. A thief must find the way out of a flooded fortress.]",
    version: 1,
    start: "start",
  },
  variables: {
    has_key: { type: "boolean", initial: false },
    gold: { type: "number", initial: 0, min: 0, max: 9 },
  },
  speakers: { guide: { name: "[Guide name, e.g. the old map]", color: "#e8863a" } },
  assets: {
    images: {
      bg_gatehouse_http: "assets/img/bg_gatehouse_http.svg",
      bg_resolver_crypt: "assets/img/bg_resolver_crypt.svg",
      bg_markup_catacombs: "assets/img/bg_markup_catacombs.svg",
      bg_script_sanctum: "assets/img/bg_script_sanctum.svg",
    },
  },
  nodes: {
    start: {
      lines: [
        { text: "[How does the hero end up here?]" },
        { speaker: "guide", text: "[The guide explains the goal: find a way out.]" },
      ],
      scene: { image: "bg_gatehouse_http" },
      next: "hub",
    },
    hub: {
      lines: [
        { text: "[Describe the central hall. Four ways lead on.]" },
        { text: "Gold: {gold}." },
      ],
      scene: { image: "bg_gatehouse_http" },
      choices: [
        { text: "[Go to place 1, e.g. the crypt]", go: "crypt" },
        { text: "[Go to place 2, e.g. the catacombs]", go: "catacombs" },
        { text: "[Go to place 3, e.g. the shrine]", go: "shrine" },
        { text: "[Try the great gate]", go: "gate" },
      ],
    },
    crypt: {
      lines: [
        { text: "[Describe place 1. The hero finds a coin.]" },
        { text: "Tip: this scene adds 1 gold each visit (an onEnter effect)." },
      ],
      scene: { image: "bg_resolver_crypt" },
      onEnter: [{ op: "add", var: "gold", value: 1 }],
      choices: [
        { text: "[Dig for treasure and never leave]", go: "ending_greedy", if: { var: "gold", op: ">=", value: 3 } },
        { text: "Back to the hall", go: "hub" },
      ],
    },
    catacombs: {
      lines: [{ text: "[Describe place 2. Something glints in the dark: the key item.]" }],
      scene: { image: "bg_markup_catacombs" },
      choices: [
        { text: "[Take the key]", go: "hub", effects: [{ op: "set", var: "has_key", value: true }] },
        { text: "[Leave it]", go: "hub" },
      ],
    },
    shrine: {
      lines: [{ speaker: "guide", text: "[Someone at place 3 offers a hint for a coin.]" }],
      scene: { image: "bg_script_sanctum" },
      choices: [
        { text: "[Pay one coin]", go: "hint", if: { var: "gold", op: ">=", value: 1 }, effects: [{ op: "add", var: "gold", value: -1 }] },
        { text: "Back to the hall", go: "hub" },
      ],
    },
    hint: {
      lines: [
        { speaker: "guide", text: "[The hint, e.g. The key lies where the dead keep their names.]" },
        { text: "Tip: a choice can need gold and spend it at the same time." },
      ],
      scene: { image: "bg_script_sanctum" },
      next: "hub",
    },
    gate: {
      lines: [{ text: "[Describe the gate that keeps the hero in.]" }],
      scene: { image: "bg_gatehouse_http" },
      choices: [
        { text: "[Use the key]", go: "ending_escape", if: { var: "has_key", op: "==", value: true } },
        { text: "[Force it open]", go: "ending_trapped" },
        { text: "Back to the hall", go: "hub" },
      ],
    },
    ending_escape: {
      lines: [{ text: "[The gate opens. Describe the way out.]" }, { text: "You leave with {gold} gold." }],
      ending: { title: "[Free at last]", kind: "good" },
    },
    ending_greedy: {
      lines: [{ text: "[The hero stays for the gold, and the water rises.]" }],
      ending: { title: "[Rich and lost]", kind: "neutral" },
    },
    ending_trapped: {
      lines: [{ text: "[The gate holds. Something wakes behind it.]" }],
      ending: { title: "[Trapped]", kind: "bad" },
    },
  },
});

const adventure: Template = {
  id: "adventure",
  title: "Adventure",
  genre: "Adventure",
  description: "A hub with four places, a key item and gold to spend.",
  cover: "covers/adventure.svg",
  scenes: 10,
  load: async () => absolutizeAssets(story(), siblingAppUrl("exam-dungeon")),
};

export default adventure;
