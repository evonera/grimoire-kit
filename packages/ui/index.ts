/**
 * Grimoire Kit UI — public API surface.
 */
export { GrimoirePlayer } from "./src/GrimoirePlayer.tsx";
export type { ThemeConfig, HudContext } from "./src/GrimoirePlayer.tsx";
export { useEngine } from "./src/useEngine.ts";
export type { EngineView, HistoryEntry, LineView, ChoiceView } from "./src/useEngine.ts";
export { DialogueBox } from "./src/DialogueBox.tsx";
export { ChoiceMenu } from "./src/ChoiceMenu.tsx";
export { SceneLayer } from "./src/SceneLayer.tsx";
export { AudioManager } from "./src/AudioManager.tsx";
export { HudBars, barFill } from "./src/HudBars.tsx";
export { StoryMap } from "./src/StoryMap.tsx";
export { HistoryPanel } from "./src/HistoryPanel.tsx";
export { SettingsPanel } from "./src/SettingsPanel.tsx";
export { SaveSlots } from "./src/SaveSlots.tsx";
export type { IntroConfig } from "./src/TitleScreen.tsx";
export { pickContinue, shouldShowContinue } from "./src/saves.ts";
