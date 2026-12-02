import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

/**
 * Builds the player that "Export as playable HTML" pastes into the downloaded file:
 * ONE self-contained IIFE (React, the engine, GrimoirePlayer and theme.css), no code split.
 * The Studio imports the output as a string (src/lib/playerBundle.ts). Run before the Studio build.
 */
export default defineConfig({
  plugins: [react()],
  // Lib mode does not replace this, and React reads it at load time.
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    outDir: "player-dist",
    emptyOutDir: true,
    copyPublicDir: false,
    lib: { entry: fileURLToPath(new URL("./src/player-export.tsx", import.meta.url)), formats: ["iife"], name: "GrimoireExport", fileName: () => "player.js" },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
