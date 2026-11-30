/**
 * GrimoirePlayer: top-level component.
 * Accepts a Story, an optional ThemeConfig, and optional autoStart.
 * The theme is applied as inline CSS custom properties (`--gk-*`), so apps
 * never need to touch theme.css. All styling lives in theme.css.
 */
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Story, VarMap } from "@grimoire/engine";
import { useEngine } from "./useEngine.ts";
import { usePersisted } from "./usePersisted.ts";
import { AudioManager } from "./AudioManager.tsx";
import { SceneLayer } from "./SceneLayer.tsx";
import { DialogueBox } from "./DialogueBox.tsx";
import type { DialogueApi } from "./DialogueBox.tsx";
import { ChoiceMenu } from "./ChoiceMenu.tsx";
import { HistoryPanel } from "./HistoryPanel.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";
import { SaveSlots } from "./SaveSlots.tsx";
import { StoryMap } from "./StoryMap.tsx";
import { TitleScreen } from "./TitleScreen.tsx";
import type { IntroConfig } from "./TitleScreen.tsx";
import { SLOT_COUNT, choicesReady, lastKey, pickContinue, slotKey, storyIdOf } from "./saves.ts";
import { sfxTrigger } from "./sfx.ts";
import type { LineView } from "./useEngine.ts";
import { createLocalStorageAdapter } from "@grimoire/engine";

/** Mapping from CSS variable name to value. e.g. { "--gk-bg": "#0d0d1a" } */
export type ThemeConfig = Record<string, string>;

/** What an app's HUD renderer receives: current variables and node id. */
export interface HudContext {
  vars: VarMap;
  nodeId: string;
}

interface GrimoirePlayerProps {
  story: Story;
  theme?: ThemeConfig;
  autoStart?: boolean;
  /** Base URL for asset paths (default ""). Applied as prefix to img/audio src. */
  assetBase?: string;
  /**
   * Slot for app-specific heads-up display (status bars, counters, ...).
   * Called on every state change; the result is drawn in a top overlay.
   * The UI package knows nothing about what the variables mean.
   */
  renderHud?: (ctx: HudContext) => ReactNode;
  /** Show the story-map button (default true). Hide it to avoid spoilers. */
  showMap?: boolean;
  /**
   * Optional title screen shown before the story starts. Its Begin / Continue
   * click unlocks audio. Without it the player behaves as before.
   */
  intro?: IntroConfig;
}

type Panel = "none" | "history" | "map" | "saves" | "settings";

const saveAdapter = createLocalStorageAdapter();
const DEFAULT_CHARS_PER_SEC = 40;
const SKIP_DELAY_MS = 60;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true,
  );
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

interface ToolButtonProps {
  icon: string;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  title?: string;
}

function ToolButton({ icon, label, onClick, pressed, disabled, title }: ToolButtonProps) {
  return (
    <button
      type="button"
      className="gk-btn gk-tool"
      onClick={onClick}
      aria-pressed={pressed}
      disabled={disabled}
      title={title}
    >
      <span aria-hidden>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

export function GrimoirePlayer({
  story,
  theme,
  autoStart = true,
  assetBase = "",
  renderHud,
  showMap = true,
  intro,
}: GrimoirePlayerProps) {
  const [started, setStarted] = useState(false);
  const { engine, line, scene, sceneEntry, choices, ending, vars, nodeId, history, canRollback, step, choose, warp, rollback, restart, load } =
    useEngine(story, autoStart && (!intro || started));

  const showIntro = !!intro && !started;
  const storyId = storyIdOf(story.meta.title);
  const continueSnap = intro
    ? pickContinue(
        saveAdapter.load(lastKey(storyId)),
        Array.from({ length: SLOT_COUNT }, (_, i) => saveAdapter.load(slotKey(storyId, i + 1))),
      )
    : null;

  const [panel, setPanel] = useState<Panel>("none");
  const [muted, setMuted] = usePersisted<boolean>("muted", false);
  const [skip, setSkip] = usePersisted<boolean>("skip", false);
  const [charsPerSec, setCharsPerSec] = usePersisted<number>("speed", DEFAULT_CHARS_PER_SEC);
  const reducedMotion = usePrefersReducedMotion();
  const dialogueApi = useRef<DialogueApi | null>(null);
  const [revealed, setRevealed] = useState<LineView | null>(null);
  const ready = choicesReady(line, revealed, reducedMotion || skip);

  const togglePanel = (p: Panel) => setPanel((cur) => (cur === p ? "none" : p));

  /** Finish the typewriter first; a second press goes to the next line. */
  const advance = () => (dialogueApi.current ? dialogueApi.current.advance() : step());

  // Skip: fast-forward through lines, stop at the first choice or ending.
  // The timer is cleared whenever skip turns off, the line changes or the player unmounts.
  useEffect(() => {
    if (!skip) return;
    if (choices !== null || ending !== null) {
      setSkip(false);
      return;
    }
    const t = window.setTimeout(step, SKIP_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [skip, line, choices, ending, step, setSkip]);

  // Keyboard: Space/Enter advance, 1-9 pick a choice.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ending || showIntro) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      if (choices) {
        if (!ready) {
          // Choices still hidden: Space/Enter finish the line, number keys do nothing.
          if ((e.key === " " || e.key === "Enter") && el?.tagName !== "BUTTON") {
            e.preventDefault();
            advance();
          }
          return;
        }
        const i = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
        const c = choices[i];
        if (c) {
          e.preventDefault();
          choose(c.index);
        }
        return;
      }
      if ((e.key === " " || e.key === "Enter") && el?.tagName !== "BUTTON") {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Map current scene's music/sfx to asset paths
  const musicSrc = scene?.music ? story.assets?.music?.[scene.music] : undefined;
  const sfxSrc = scene?.sfx ? story.assets?.sfx?.[scene.sfx] : undefined;

  const begin = () => setStarted(true);
  const resume = () => {
    if (continueSnap) load(continueSnap);
    setStarted(true);
  };

  const speakerColor = line?.speaker
    ? Object.values(story.speakers ?? {}).find((sp) => sp.name === line.speaker)?.color
    : undefined;

  return (
    <div className="gk-player" style={theme as CSSProperties | undefined}>
      <AudioManager
        musicSrc={musicSrc ? `${assetBase}${musicSrc}` : undefined}
        sfxKey={sfxTrigger(sceneEntry, scene?.sfx)}
        sfxSrc={sfxSrc ? `${assetBase}${sfxSrc}` : undefined}
        muted={muted}
      />

      <SceneLayer scene={scene} assets={story.assets} baseUrl={assetBase} />

      {renderHud && <div className="gk-hud">{renderHud({ vars, nodeId })}</div>}

      {showIntro && intro && (
        <TitleScreen intro={intro} canContinue={continueSnap !== null} onBegin={begin} onContinue={resume} />
      )}

      <div className="gk-ui" hidden={showIntro}>
        {ending && (
          <div className="gk-panel gk-ending" role="status">
            <div className="gk-ending__label">The End</div>
            <div className="gk-ending__title">{ending.title}</div>
            {ending.kind && <div className="gk-ending__kind">{ending.kind} ending</div>}
            <div className="gk-ending__actions">
              <button type="button" className="gk-btn gk-btn--primary" autoFocus onClick={restart}>
                Play again
              </button>
            </div>
          </div>
        )}

        {!ending && (
          <DialogueBox
            line={line}
            speakerColor={speakerColor}
            charsPerSec={charsPerSec}
            instant={reducedMotion || skip}
            onNext={step}
            onRevealed={setRevealed}
            apiRef={dialogueApi}
          />
        )}

        {!ending && <ChoiceMenu choices={choices} onChoose={choose} visible={ready} />}

        {panel === "history" && <HistoryPanel history={history} />}
        {panel === "map" && showMap && (
          <StoryMap
            story={story}
            currentNodeId={nodeId}
            onWarp={(id) => {
              warp(id);
              setPanel("none");
            }}
          />
        )}
        {panel === "saves" && (
          <SaveSlots
            engine={engine}
            storyId={storyId}
            onLoad={(snap) => load(snap)}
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

        <div className="gk-toolbar" role="toolbar" aria-label="Player controls">
          {!ending && !choices && <ToolButton icon="▶" label="Next" onClick={advance} title="Next (Space)" />}
          <ToolButton icon="←" label="Back" onClick={rollback} disabled={!canRollback} />
          <ToolButton
            icon="⏩"
            label="Skip"
            onClick={() => setSkip(!skip)}
            pressed={skip}
            disabled={!!ending}
            title="Fast-forward until a choice or ending"
          />
          <ToolButton icon="📜" label="Log" onClick={() => togglePanel("history")} pressed={panel === "history"} />
          {showMap && <ToolButton icon="🗺" label="Map" onClick={() => togglePanel("map")} pressed={panel === "map"} />}
          <ToolButton icon="💾" label="Saves" onClick={() => togglePanel("saves")} pressed={panel === "saves"} />
          <ToolButton icon="⚙" label="Settings" onClick={() => togglePanel("settings")} pressed={panel === "settings"} />
        </div>
      </div>
    </div>
  );
}
