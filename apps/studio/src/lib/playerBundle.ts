// The built player (see vite.player.config.ts). `pnpm -F studio build:player` writes it; it is not committed.
// Loaded only when the user exports, so the editor does not carry it.
// A glob, not a plain import: on a clean checkout the file is missing, and tests, typecheck, dev and build must still work.
const files = import.meta.glob<string>("../../player-dist/player.js", { query: "?raw", import: "default" });

/** The player source, or a rejection when `build:player` has not run (the export then shows its "run the build" message). */
export const loadPlayerBundle = async (): Promise<string> => {
  const load = Object.values(files)[0];
  if (!load) throw new Error("player-dist/player.js is missing. Run pnpm -F studio build:player.");
  return load();
};
