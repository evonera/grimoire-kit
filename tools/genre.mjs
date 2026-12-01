// The words the skeleton must never contain (.kiro/steering/skeleton-boundary.md).
// Shared by tools/boundary.test.ts (checks the files) and the guard hook in
// tools/kiro-hook.mjs (stops the agent before it writes one).
export const GENRE = /hollow|horror|quiz|dungeon|exam|ghost|torch/i;

// Paths that are the skeleton: packages/engine/src and packages/ui/src.
export const SKELETON_SRC = /(^|\/)packages\/(engine|ui)\/src\//;
