import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "../lib/assetUrls.ts";
import { siblingAppUrl } from "../lib/urls.ts";
import type { Template } from "./types.ts";

/** A first date with an affection meter and three endings. */
const story = (): Story => ({
  meta: {
    title: "One Summer Evening",
    author: "[Your name]",
    description: "[One line about the couple, e.g. Two old friends meet again at a summer fair.]",
    version: 1,
    start: "meet",
  },
  variables: { affection: { type: "number", initial: 1, min: 0, max: 5 } },
  speakers: {
    you: { name: "[Your character's name]", color: "#e0b93a" },
    them: { name: "[Their name]", color: "#e07a9a" },
  },
  assets: {
    images: {
      bg_garden: "assets/img/bg_garden.svg",
      bg_kitchen: "assets/img/bg_kitchen.svg",
      bg_porch: "assets/img/bg_porch.svg",
    },
  },
  nodes: {
    meet: {
      lines: [
        { text: "[Where and how do they meet?]" },
        { speaker: "them", text: "[Their first words.]" },
      ],
      scene: { image: "bg_garden" },
      choices: [
        { text: "[A warm reply]", go: "cafe", effects: [{ op: "add", var: "affection", value: 1 }] },
        { text: "[A cool reply]", go: "cafe" },
        { text: "[A teasing reply]", go: "cafe", effects: [{ op: "add", var: "affection", value: -1 }] },
      ],
    },
    cafe: {
      lines: [
        { text: "[They find a table somewhere quiet. Describe it.]" },
        { speaker: "them", text: "[They ask a personal question.]" },
        { text: "Tip: choices can add to affection. Affection now: {affection}." },
      ],
      scene: { image: "bg_kitchen" },
      choices: [
        { text: "[Share a secret]", go: "rain", effects: [{ op: "add", var: "affection", value: 2 }] },
        { text: "[Change the subject]", go: "rain" },
      ],
    },
    rain: {
      lines: [
        { text: "[Something happens on the way, e.g. a sudden rain.]" },
        { speaker: "you", text: "[What your character says.]" },
      ],
      scene: { image: "bg_garden" },
      choices: [
        { text: "[Share your umbrella]", go: "walk", effects: [{ op: "add", var: "affection", value: 1 }] },
        { text: "[Run for cover]", go: "walk" },
      ],
    },
    walk: {
      lines: [{ text: "[They walk on together. Describe the street.]" }],
      scene: { image: "bg_porch" },
      choices: [
        { text: "[Hold their hand]", go: "confess", if: { var: "affection", op: ">=", value: 3 } },
        { text: "[Walk them home]", go: "doorstep" },
      ],
    },
    confess: {
      lines: [
        { speaker: "you", text: "[Your character says how they feel.]" },
        { text: "Tip: this scene only appears when affection is 3 or more." },
      ],
      scene: { image: "bg_porch" },
      choices: [
        { text: "[Say it all]", go: "doorstep", effects: [{ op: "add", var: "affection", value: 1 }] },
        { text: "[Hold back]", go: "doorstep" },
      ],
    },
    doorstep: {
      lines: [
        { text: "[At their door. A pause.]" },
        { speaker: "them", text: "[What they say before going in.]" },
      ],
      scene: { image: "bg_porch" },
      next: "finale",
    },
    finale: {
      lines: [{ text: "[The moment of decision.]" }],
      scene: { image: "bg_porch" },
      choices: [
        { text: "[Lean in]", go: "ending_together", if: { var: "affection", op: ">=", value: 4 } },
        { text: "[Say goodnight, and mean it]", go: "ending_apart", if: { var: "affection", op: "<=", value: 1 } },
        { text: "[Say goodnight]", go: "ending_friends" },
      ],
    },
    ending_together: {
      lines: [{ speaker: "them", text: "[A happy ending in their words.]" }],
      ending: { title: "[Together]", kind: "good" },
    },
    ending_friends: {
      lines: [{ text: "[They part as friends. Maybe one day.]" }],
      ending: { title: "[Just friends]", kind: "neutral" },
    },
    ending_apart: {
      lines: [{ text: "[It was not meant to be.]" }],
      ending: { title: "[Apart]", kind: "bad" },
    },
  },
});

const romance: Template = {
  id: "romance",
  title: "Romance",
  genre: "Romance",
  description: "A first date. Choices move an affection meter toward one of three endings.",
  cover: "covers/romance.svg",
  scenes: 10,
  load: async () => absolutizeAssets(story(), siblingAppUrl("the-hollow")),
};

export default romance;
