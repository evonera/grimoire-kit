import { defineConfig } from "vitest/config";

// Separate from the root config so tool tests run without touching it.
export default defineConfig({
  test: { include: ["*.test.ts"], environment: "node" },
});
