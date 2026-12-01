// The built player (see vite.player.config.ts). `pnpm -F studio build:player` writes it; it is not committed.
// Loaded only when the user exports, so the editor does not carry it.
export const loadPlayerBundle = async (): Promise<string> => (await import("../../player-dist/player.js?raw")).default;
