/** Studio-side caps. The story format itself has none; these keep exports sane. */
const KB = 1024;
const MB = 1024 * KB;

export const LIMITS = {
  lineText: 600,
  choiceText: 120,
  name: 40,
  scenes: 300,
  /** Warn in the UI at this project size (bytes of exported JSON). */
  projectWarn: 4 * MB,
  /** Refuse uploads and imports past this size. */
  projectMax: 8 * MB,
  background: { bytes: 2 * MB, width: 1920, height: 1080 },
  sprite: { bytes: 1 * MB, width: 1024, height: 1536 },
  audio: { bytes: 3 * MB },
  undoSteps: 30,
} as const;

export type AssetKind = "background" | "sprite" | "music" | "sfx";
