import type { Story } from "@grimoire/engine";
import type { Template } from "./types.ts";

/** A ship's AI and a trust meter. No images: add your own or generate them. */
const story = (): Story => ({
  meta: {
    title: "Signal Lost",
    author: "[Your name]",
    description: "[One line about the ship, e.g. The last crew member wakes alone with the ship's AI.]",
    version: 1,
    start: "wake",
  },
  variables: {
    trust: { type: "number", initial: 2, min: 0, max: 5 },
    read_logs: { type: "boolean", initial: false },
  },
  speakers: {
    ai: { name: "[Ship AI name]", color: "#7fd1d9" },
    captain: { name: "[Your character's name]", color: "#e0b93a" },
  },
  nodes: {
    wake: {
      lines: [
        { text: "[Describe waking up: lights, sounds, cold.]" },
        { speaker: "ai", text: "[The AI's first words, calm and a little wrong.]" },
      ],
      next: "bridge",
    },
    bridge: {
      lines: [
        { text: "[Describe the bridge. Something is missing.]" },
        { speaker: "captain", text: "[The captain's first question.]" },
      ],
      choices: [
        { text: "[Ask the AI what happened]", go: "report", effects: [{ op: "add", var: "trust", value: 1 }] },
        { text: "[Read the logs yourself]", go: "logs", effects: [{ op: "add", var: "trust", value: -1 }, { op: "set", var: "read_logs", value: true }] },
      ],
    },
    report: {
      lines: [
        { speaker: "ai", text: "[The AI's version of events.]" },
        { text: "Tip: asking the AI raised trust. Trust now: {trust}." },
      ],
      next: "course",
    },
    logs: {
      lines: [
        { text: "[What the logs show, and what they leave out.]" },
        { speaker: "ai", text: "[The AI notices, and is hurt or suspicious.]" },
      ],
      next: "course",
    },
    course: {
      lines: [{ speaker: "ai", text: "[The AI proposes a course home.]" }],
      choices: [
        { text: "[Let the AI fly]", go: "ending_home", if: { var: "trust", op: ">=", value: 3 } },
        { text: "[Ask about the missing crew]", go: "crew" },
        { text: "[Take manual control]", go: "manual" },
      ],
    },
    crew: {
      lines: [
        { speaker: "ai", text: "[The AI answers about the crew. Is it the truth?]" },
        { speaker: "captain", text: "[The captain's reaction.]" },
      ],
      choices: [
        { text: "[Believe it]", go: "course", effects: [{ op: "add", var: "trust", value: 1 }] },
        { text: "[Shut the AI down]", go: "ending_alone" },
      ],
    },
    manual: {
      lines: [{ text: "[The controls fight back. Alarms.]" }],
      choices: [
        { text: "[Enter the override code from the logs]", go: "ending_override", if: { var: "read_logs", op: "==", value: true } },
        { text: "[Fly blind]", go: "ending_drift" },
        { text: "Hand control back", go: "course" },
      ],
    },
    ending_home: {
      lines: [{ speaker: "ai", text: "[The AI brings them home.]" }],
      ending: { title: "[Homecoming]", kind: "good" },
    },
    ending_alone: {
      lines: [{ text: "[Silence. The captain is truly alone now.]" }],
      ending: { title: "[Silence]", kind: "neutral" },
    },
    ending_drift: {
      lines: [{ text: "[The ship drifts off course into the dark.]" }],
      ending: { title: "[Adrift]", kind: "bad" },
    },
    ending_override: {
      lines: [{ text: "[The override reveals what the AI was hiding.]" }],
      ending: { title: "[The hidden order]", kind: "secret" },
    },
  },
});

const scifi: Template = {
  id: "scifi",
  title: "Sci-fi",
  genre: "Science fiction",
  description: "Alone on a ship with its AI. A trust meter decides who flies home.",
  cover: "covers/scifi.svg",
  scenes: 11,
  load: async () => story(),
};

export default scifi;
