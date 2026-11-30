/**
 * GrimoirePlayer: top-level component.
 * Accepts a Story, an optional ThemeConfig, and optional autoStart.
 * Applies theme custom properties inline so apps never need to touch theme.css.
 */
import { useCallback, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Story } from "@grimoire/engine";
import { useEngine } from "./useEngine.ts";
import { AudioManager } from "./AudioManager.tsx";
import { SceneLayer } from "./SceneLayer.tsx";
import { DialogueBox } from "./DialogueBox.tsx";
import { ChoiceMenu } from "./ChoiceMenu.tsx";
import { HistoryPanel } from "./HistoryPanel.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";
import { SaveSlots } from "./SaveSlots.tsx";
import { StoryMap } from "./StoryMap.tsx";

/** Mapping from CSS variable name to value. e.g. { "--gk-bg": "#0d0d1a" } */
export type ThemeConfig = Record<string, string>;

interface GrimoirePlayerProps {
  story: Story;
  theme?: ThemeConfig;
  autoStart?: boolean;
  /** Base URL for asset paths (default ""). Applied as prefix to img/audio src. */
  assetBase?: string;
}

type Panel = "none" | "history" | "map" | "settings";

const DEFAULT_CHARS_PER_SEC = 40;

export function GrimoirePlayer({ story, theme, autoStart = true, assetBase = "" }: GrimoirePlayerProps) {
  const {
    engine,
    line,
    scene,
    choices,
    ending,
    history,
    canRollback,
    step,
    choose,
    warp,
    rollback,
    skipAhead,
  } = useEngine(story, autoStart);

  const [panel, setPanel] = useState<Panel>("none");
  const [muted, setMuted] = useState(false);
  const [skip, setSkip] = useState(false);
  const [charsPerSec, setCharsPerSec] = useState(DEFAULT_CHARS_PER_SEC);
  const revealDoneRef = useRef(false);

  const togglePanel = (p: Panel) => setPanel((cur) => (cur === p ? "none" : p));

  // When skip is on and the dialogue finishes revealing, advance.
  const onRevealDone = useCallback(() => {
    if (skip && !revealDoneRef.current && choices === null && ending === null) {
      revealDoneRef.current = true;
      setTimeout(() => { revealDoneRef.current = false; step(); }, 300);
    }
  }, [skip, choices, ending, step]);

  // Map current scene's music/sfx to asset paths
  const musicSrc = scene?.music ? story.assets?.music?.[scene.music] : undefined;
  const sfxSrc = scene?.sfx ? story.assets?.sfx?.[scene.sfx] : undefined;
  const musicFullSrc = musicSrc ? `${assetBase}${musicSrc}` : undefined;
  const sfxFullSrc = sfxSrc ? `${assetBase}${sfxSrc}` : undefined;

  // Speaker color lookup for the current line
  const speakerColorMap = story.speakers ?? {};
  const currentSpeakerColor = line?.speaker
    ? Object.entries(speakerColorMap).find(([, sp]) => sp.name === line.speaker)?.[1]?.color
    : undefined;

  const themeStyle = theme as CSSProperties | undefined;

  return (
    <div
      className="gk-player relative flex flex-col"
      style={{
        fontFamily: "var(--gk-font)",
        background: "var(--gk-bg)",
        color: "var(--gk-text)",
        minHeight: "100dvh",
        ...themeStyle,
      }}
    >
      <AudioManager musicSrc={musicFullSrc} sfxSrc={sfxFullSrc} muted={muted} />

      {/* Scene background */}
      <SceneLayer scene={scene} assets={story.assets} baseUrl={assetBase} />

      {/* Main content overlay */}
      <div className="relative z-10 flex flex-1 flex-col justify-end gap-4 p-4 md:p-6">

        {/* Ending screen */}
        {ending && (
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 rounded-lg border p-8 text-center"
            style={{ background: "var(--gk-panel)", borderColor: "var(--gk-accent)" }}>
            <div className="text-2xl font-bold" style={{ color: "var(--gk-accent)" }}>
              The End
            </div>
            <div className="text-xl">{ending.title}</div>
            {ending.kind && (
              <div className="text-sm capitalize opacity-70">{ending.kind} ending</div>
            )}
          </div>
        )}

        {/* Dialogue */}
        {!ending && (
          <DialogueBox
            line={line}
            speakerColor={currentSpeakerColor}
            charsPerSec={charsPerSec}
            onRevealDone={onRevealDone}
          />
        )}

        {/* Choices */}
        {!ending && choices && (
          <ChoiceMenu choices={choices} onChoose={choose} />
        )}

        {/* Controls toolbar */}
        {!ending && (
          <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              {/* Step / advance */}
              {!choices && !ending && (
                <button
                  type="button"
                  onClick={step}
                  className="rounded-md border px-3 py-1 text-sm"
                  style={{
                    background: "var(--gk-choice-bg)",
                    color: "var(--gk-choice-text)",
                    borderColor: "var(--gk-accent)",
                  }}
                  aria-label="Advance to next line"
                >
                  ▶ Next
                </button>
              )}
              {/* Rollback */}
              <button
                type="button"
                onClick={rollback}
                disabled={!canRollback}
                className="rounded-md border px-3 py-1 text-sm disabled:opacity-40"
                style={{
                  background: "var(--gk-choice-bg)",
                  color: "var(--gk-choice-text)",
                  borderColor: "var(--gk-accent)",
                }}
                aria-label="Go back one step"
              >
                ← Back
              </button>
              {/* Skip ahead */}
              <button
                type="button"
                onClick={skipAhead}
                className="rounded-md border px-3 py-1 text-sm"
                style={{
                  background: "var(--gk-choice-bg)",
                  color: "var(--gk-choice-text)",
                  borderColor: "var(--gk-accent)",
                }}
                aria-label="Fast-forward to next choice"
              >
                ⏭ Skip
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => togglePanel("history")}
                className="rounded-md border px-2 py-1 text-xs"
                aria-pressed={panel === "history"}
                style={{
                  background: panel === "history" ? "var(--gk-accent)" : "var(--gk-choice-bg)",
                  color: panel === "history" ? "var(--gk-bg)" : "var(--gk-choice-text)",
                  borderColor: "var(--gk-accent)",
                }}>
                📜 Log
              </button>
              <button type="button" onClick={() => togglePanel("map")}
                className="rounded-md border px-2 py-1 text-xs"
                aria-pressed={panel === "map"}
                style={{
                  background: panel === "map" ? "var(--gk-accent)" : "var(--gk-choice-bg)",
                  color: panel === "map" ? "var(--gk-bg)" : "var(--gk-choice-text)",
                  borderColor: "var(--gk-accent)",
                }}>
                🗺 Map
              </button>
              <button type="button" onClick={() => togglePanel("settings")}
                className="rounded-md border px-2 py-1 text-xs"
                aria-pressed={panel === "settings"}
                style={{
                  background: panel === "settings" ? "var(--gk-accent)" : "var(--gk-choice-bg)",
                  color: panel === "settings" ? "var(--gk-bg)" : "var(--gk-choice-text)",
                  borderColor: "var(--gk-accent)",
                }}>
                ⚙ Settings
              </button>
              <SaveSlots
                engine={engine}
                storyId={story.meta.title.toLowerCase().replace(/\s+/g, "-")}
                onLoad={() => step()}
              />
            </div>
          </div>
        )}

        {/* Slide-in panels */}
        {panel === "history" && <HistoryPanel history={history} />}
        {panel === "map" && (
          <StoryMap
            story={story}
            currentNodeId={engine.state.nodeId}
            onWarp={(nodeId) => { warp(nodeId); setPanel("none"); }}
          />
        )}
        {panel === "settings" && (
          <SettingsPanel
            charsPerSec={charsPerSec}
            onCharsPerSec={setCharsPerSec}
            muted={muted}
            onMuted={setMuted}
            skip={skip}
            onSkip={setSkip}
          />
        )}
      </div>
    </div>
  );
}
