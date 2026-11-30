import type { Story } from "@grimoire/engine";
import { absolutizeAssets } from "../lib/assetUrls.ts";
import { siblingAppUrl } from "../lib/urls.ts";
import type { Template } from "./types.ts";

/** A locked-room case: three clues as flags, and an accusation that needs proof. */
const story = (): Story => ({
  meta: {
    title: "The Locked Study",
    author: "[Your name]",
    description: "[One line about your case, e.g. A professor is found in a study locked from the inside.]",
    version: 1,
    start: "arrival",
  },
  variables: {
    found_letter: { type: "boolean", initial: false },
    found_key: { type: "boolean", initial: false },
    found_mud: { type: "boolean", initial: false },
  },
  speakers: {
    detective: { name: "[Detective name]", color: "#c9a227" },
    butler: { name: "[Suspect 1, e.g. the butler]", color: "#8fb3d9" },
    heiress: { name: "[Suspect 2, e.g. the heiress]", color: "#d98fb3" },
  },
  assets: {
    images: {
      bg_hallway: "assets/img/bg_hallway.svg",
      bg_kitchen: "assets/img/bg_kitchen.svg",
      bg_porch: "assets/img/bg_porch.svg",
      bg_cellar: "assets/img/bg_cellar.svg",
    },
  },
  nodes: {
    arrival: {
      lines: [
        { text: "[Describe the house and the night the detective arrives.]" },
        { speaker: "detective", text: "[The detective's first words, e.g. Nobody leaves until I know who did this.]" },
      ],
      scene: { image: "bg_hallway" },
      next: "study",
    },
    study: {
      lines: [
        { text: "[Describe the room where the crime happened. The door was locked from the inside.]" },
        { speaker: "detective", text: "Where do I start?" },
      ],
      scene: { image: "bg_hallway" },
      choices: [
        { text: "[Search the desk]", go: "desk" },
        { text: "[Examine the window]", go: "window" },
        { text: "[Talk to the suspects]", go: "suspects" },
        { text: "[Name the culprit]", go: "accuse" },
      ],
    },
    desk: {
      lines: [
        { text: "[Clue 1: describe what the detective finds in the desk, e.g. a torn letter.]" },
        { speaker: "detective", text: "[What the clue tells the detective.]" },
        { text: "Tip: this scene sets found_letter to true. Later choices check it." },
      ],
      scene: { image: "bg_kitchen" },
      onEnter: [{ op: "set", var: "found_letter", value: true }],
      next: "study",
    },
    window: {
      lines: [
        { text: "[Clue 2: what is odd about the window, e.g. fresh mud on the sill.]" },
        { speaker: "detective", text: "[The detective's thought about it.]" },
      ],
      scene: { image: "bg_porch" },
      onEnter: [{ op: "set", var: "found_mud", value: true }],
      next: "study",
    },
    suspects: {
      lines: [{ text: "[Describe where the suspects wait.]" }],
      scene: { image: "bg_cellar" },
      choices: [
        { text: "[Question suspect 1]", go: "butler" },
        { text: "[Question suspect 2]", go: "heiress" },
        { text: "Back to the study", go: "study" },
      ],
    },
    butler: {
      lines: [
        { speaker: "butler", text: "[Suspect 1's alibi.]" },
        { speaker: "detective", text: "[A sharp question.]" },
      ],
      scene: { image: "bg_cellar" },
      choices: [
        { text: "[Show the letter]", go: "butler_key", if: { var: "found_letter", op: "==", value: true } },
        { text: "Thank them", go: "suspects" },
      ],
    },
    butler_key: {
      lines: [
        { speaker: "butler", text: "[Suspect 1 cracks and hands over something, e.g. a second key.]" },
        { text: "Tip: this choice only appears after the letter was found (found_letter == true)." },
      ],
      scene: { image: "bg_cellar" },
      onEnter: [{ op: "set", var: "found_key", value: true }],
      next: "suspects",
    },
    heiress: {
      lines: [
        { speaker: "heiress", text: "[Suspect 2's story. Plant a doubt here.]" },
        { speaker: "detective", text: "[The detective's reply.]" },
      ],
      scene: { image: "bg_cellar" },
      next: "suspects",
    },
    accuse: {
      lines: [{ speaker: "detective", text: "[The detective gathers everyone. Who did it?]" }],
      scene: { image: "bg_hallway" },
      choices: [
        { text: "[Suspect 1, and here is the key]", go: "ending_solved", if: { var: "found_key", op: "==", value: true } },
        { text: "[Nobody locked it: the window was the way in]", go: "ending_secret", if: { all: [{ var: "found_mud", op: "==", value: true }, { var: "found_letter", op: "==", value: true }] } },
        { text: "[Suspect 1, on a hunch]", go: "ending_bluff" },
        { text: "[Suspect 2]", go: "ending_wrong" },
        { text: "Not yet. Keep looking.", go: "study" },
      ],
    },
    ending_solved: {
      lines: [{ speaker: "detective", text: "[The detective explains the case. The culprit confesses.]" }],
      ending: { title: "[Case closed]", kind: "good" },
    },
    ending_secret: {
      lines: [{ speaker: "detective", text: "[The twist: how the room was really entered.]" }],
      ending: { title: "[The open window]", kind: "secret" },
    },
    ending_bluff: {
      lines: [{ text: "[Without proof, the culprit walks free.]" }],
      ending: { title: "[Not enough proof]", kind: "neutral" },
    },
    ending_wrong: {
      lines: [{ text: "[The wrong person is taken away.]" }],
      ending: { title: "[The wrong suspect]", kind: "bad" },
    },
  },
});

const mystery: Template = {
  id: "mystery",
  title: "Mystery",
  genre: "Mystery",
  description: "A locked-room case. Find clues, question suspects, then name who did it.",
  cover: "covers/mystery.svg",
  scenes: 13,
  load: async () => absolutizeAssets(story(), siblingAppUrl("the-hollow")),
};

export default mystery;
