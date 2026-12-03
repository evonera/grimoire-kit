/**
 * GrimoirePlayer: top-level component.
 * Accepts a Story, an optional ThemeConfig, and optional autoStart.
 * The theme is applied as inline CSS custom properties (`--gk-*`), so apps
 * never need to touch theme.css. All styling lives in theme.css.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Story, VarMap } from "@grimoire/engine";
import { useEngine } from "./useEngine.ts";
import { unlockedChoices } from "./deriveView.ts";
import { usePersisted } from "./usePersisted.ts";
import { AudioManager } from "./AudioManager.tsx";
import { SceneLayer } from "./SceneLayer.tsx";
import { SpriteLayer } from "./SpriteLayer.tsx";
import { DialogueBox } from "./DialogueBox.tsx";
import type { DialogueApi } from "./DialogueBox.tsx";
import { ChoiceMenu } from "./ChoiceMenu.tsx";
import { Panel } from "./Panel.tsx";
import { QuickMenu } from "./QuickMenu.tsx";
import type { QuickItem } from "./QuickMenu.tsx";
import { DEFAULT_AUTO_SPEED, autoAdvanceDelay, textScale, volumeOf } from "./settings.ts";
import { HistoryPanel } from "./HistoryPanel.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";
import { Icon } from "./icons.tsx";
import { SaveSlots } from "./SaveSlots.tsx";
import { StoryMap } from "./StoryMap.tsx";
import { TitleScreen } from "./TitleScreen.tsx";
import type { IntroConfig } from "./TitleScreen.tsx";
import { SLOT_COUNT, choicesReady, lastKey, pickContinue, slotKey, storyIdOf } from "./saves.ts";
import { sfxTrigger } from "./sfx.ts";
import type { LineView } from "./useEngine.ts";
import { createLocalStorageAdapter } from "@grimoire/engine";
import { playerStyle } from "./themeStyle.ts";
import { HudBars } from "./HudBars.tsx";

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

/** Backdrop for the title screen: the start node's scene image, else the first scene image found. */
function titleBackdrop(story: Story): string | undefined {
  const pick = (id: string) => {
    const img = story.nodes[id]?.scene?.image;
    return img ? story.assets?.images?.[img] : undefined;
  };
  const fromStart = pick(story.meta.start);
  if (fromStart) return fromStart;
  for (const id of Object.keys(story.nodes)) {
    const found = pick(id);
    if (found) return found;
  }
  return undefined;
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
  const [auto, setAuto] = usePersisted<boolean>("auto", false);
  const [charsPerSec, setCharsPerSec] = usePersisted<number>("speed", DEFAULT_CHARS_PER_SEC);
  const [autoSpeed, setAutoSpeed] = usePersisted<number>("autospeed", DEFAULT_AUTO_SPEED);
  const [master, setMaster] = usePersisted<number>("vol-master", 100);
  const [music, setMusic] = usePersisted<number>("vol-music", 100);
  const [sfx, setSfx] = usePersisted<number>("vol-sfx", 100);
  const [reduceSetting, setReduceSetting] = usePersisted<boolean>("reduce-motion", false);
  const [textSize, setTextSize] = usePersisted<number>("text-size", 0);
  const reducedMotion = usePrefersReducedMotion() || reduceSetting;
  const dialogueApi = useRef<DialogueApi | null>(null);
  const [revealed, setRevealed] = useState<LineView | null>(null);
  const ready = choicesReady(line, revealed, reducedMotion || skip);

  const togglePanel = (p: Panel) => setPanel((cur) => (cur === p ? "none" : p));
  const closePanel = () => setPanel("none");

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
    if (panel !== "none") return;
    const t = window.setTimeout(step, SKIP_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [skip, line, choices, ending, step, setSkip, panel]);

  // Auto: once a line is fully shown, wait a reading-time delay, then go on.
  // It pauses at choices, endings and while a panel is open, and stays on.
  useEffect(() => {
    if (!auto || skip || showIntro || panel !== "none" || choices !== null || ending !== null || !line || !ready) return;
    const t = window.setTimeout(step, autoAdvanceDelay(line.text.length, autoSpeed));
    return () => window.clearTimeout(t);
  }, [auto, skip, showIntro, panel, choices, ending, line, ready, autoSpeed, step]);

  // Keyboard: Space/Enter advance, 1-9 pick a choice.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ending || showIntro || panel !== "none") return;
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

  const speakerColors = useMemo(() => {
    const out: Record<string, string> = {};
    for (const sp of Object.values(story.speakers ?? {})) if (sp.color) out[sp.name] = sp.color;
    return out;
  }, [story]);
  const spriteMap = useMemo(() => {
    const out: Record<string, string> = {};
    for (const sp of Object.values(story.speakers ?? {})) if (sp.sprite) out[sp.name] = sp.sprite;
    return out;
  }, [story]);
  const speakerColor = line?.speaker ? speakerColors[line.speaker] : undefined;

  // Choices that only exist because of something the player did get a small marker.
  const unlocked = useMemo(() => (choices ? unlockedChoices(story, nodeId, choices) : new Set<number>()), [choices, story, nodeId]);

  const backdrop = useMemo(() => {
    const src = titleBackdrop(story);
    return src ? `${assetBase}${src}` : undefined;
  }, [story, assetBase]);

  const items: QuickItem[] = [
    { id: "back", icon: "back", label: "Back", onClick: rollback, disabled: !canRollback },
    {
      id: "skip",
      icon: "skip",
      label: "Skip",
      onClick: () => {
        setSkip(!skip);
        if (!skip) setAuto(false);
      },
      pressed: skip,
      disabled: !!ending,
      title: "Fast-forward until a choice or ending",
    },
    {
      id: "auto",
      icon: "auto",
      label: "Auto",
      onClick: () => {
        setAuto(!auto);
        if (!auto) setSkip(false);
      },
      pressed: auto,
      disabled: !!ending,
      title: "Advance on its own after each line",
    },
    { id: "log", icon: "history", label: "Log", onClick: () => togglePanel("history"), pressed: panel === "history" },
    ...(showMap ? [{ id: "map", icon: "map" as const, label: "Map", onClick: () => togglePanel("map"), pressed: panel === "map" }] : []),
    { id: "saves", icon: "save", label: "Saves", onClick: () => togglePanel("saves"), pressed: panel === "saves" },
    { id: "settings", icon: "settings", label: "Settings", onClick: () => togglePanel("settings"), pressed: panel === "settings" },
  ];
  const quick = <QuickMenu items={items} />;

  const style = playerStyle(story, theme, textScale(textSize)) as CSSProperties;

  return (
    <main className="gk-player" style={style} data-reduce-motion={reducedMotion ? "true" : undefined}>
      <AudioManager
        musicSrc={musicSrc ? `${assetBase}${musicSrc}` : undefined}
        sfxKey={sfxTrigger(sceneEntry, scene?.sfx)}
        sfxSrc={sfxSrc ? `${assetBase}${sfxSrc}` : undefined}
        muted={muted}
        musicVolume={volumeOf(master) * volumeOf(music)}
        sfxVolume={volumeOf(master) * volumeOf(sfx)}
      />

      <SceneLayer scene={scene} assets={story.assets} baseUrl={assetBase} reduceMotion={reducedMotion} />

      <SpriteLayer sprites={spriteMap} speaker={line?.speaker} resetKey={sceneEntry ?? ""} baseUrl={assetBase} />

      {renderHud && <div className="gk-hud">{renderHud({ vars, nodeId })}</div>}
      {!renderHud && story.meta.hud && story.meta.hud.length > 0 && (
        <div className="gk-hud">
          <HudBars bars={story.meta.hud} vars={vars} />
        </div>
      )}

      {showIntro && intro && (
        <TitleScreen
          intro={intro}
          canContinue={continueSnap !== null}
          onBegin={begin}
          onContinue={resume}
          backdrop={backdrop}
          onSettings={() => setPanel("settings")}
        />
      )}

      <div className="gk-ui" hidden={showIntro}>
        {/* The title screen has the visible h1; while playing, the page keeps one for screen readers. */}
        <h1 className="gk-sr">{story.meta.title}</h1>
        <div className="gk-scrim" aria-hidden />
        <div className="gk-dim" aria-hidden data-on={choices && ready ? "true" : undefined} />

        <div className="gk-stage">
          {ending && (
            <div className="gk-ending" role="status">
              <div className="gk-ending__label">The End</div>
              <div className="gk-ending__title">{ending.title}</div>
              {ending.kind && <div className="gk-ending__kind">{ending.kind} ending</div>}
              <div className="gk-ending__actions">
                <button type="button" className="gk-btn gk-btn--primary" autoFocus onClick={restart}>
                  <Icon name="play" size={16} />
                  <span>Play again</span>
                </button>
              </div>
            </div>
          )}
          {!ending && <ChoiceMenu choices={choices} onChoose={choose} visible={ready} unlocked={unlocked} />}
        </div>

        {ending ? (
          <div className="gk-dialogue gk-dialogue--bar">{quick}</div>
        ) : (
          <DialogueBox
            line={line}
            speakerColor={speakerColor}
            charsPerSec={charsPerSec}
            instant={reducedMotion || skip}
            onNext={step}
            onRevealed={setRevealed}
            apiRef={dialogueApi}
            nodeKey={nodeId}
            continuePrompt={choices === null}
            footer={quick}
          />
        )}
      </div>

      {panel === "history" && (
        <Panel title="Log" onClose={closePanel}>
          <HistoryPanel history={history} colors={speakerColors} />
        </Panel>
      )}
      {panel === "map" && showMap && (
        <Panel title="Story map" onClose={closePanel} className="gk-sheet--wide">
          <StoryMap
            story={story}
            currentNodeId={nodeId}
            onWarp={(id) => {
              warp(id);
              setPanel("none");
            }}
          />
        </Panel>
      )}
      {panel === "saves" && (
        <Panel title="Saves" onClose={closePanel}>
          <SaveSlots engine={engine} storyId={storyId} story={story} assetBase={assetBase} onLoad={(snap) => load(snap)} />
        </Panel>
      )}
      {panel === "settings" && (
        <Panel title="Settings" onClose={closePanel}>
          <SettingsPanel
            charsPerSec={charsPerSec}
            onCharsPerSec={setCharsPerSec}
            muted={muted}
            onMuted={setMuted}
            skip={skip}
            onSkip={(v) => {
              setSkip(v);
              if (v) setAuto(false);
            }}
            auto={auto}
            onAuto={(v) => {
              setAuto(v);
              if (v) setSkip(false);
            }}
            autoSpeed={autoSpeed}
            onAutoSpeed={setAutoSpeed}
            volumes={{ master, music, sfx }}
            onVolume={(kind, v) => (kind === "master" ? setMaster(v) : kind === "music" ? setMusic(v) : setSfx(v))}
            reduceMotion={reduceSetting}
            onReduceMotion={setReduceSetting}
            textSize={textSize}
            onTextSize={setTextSize}
          />
        </Panel>
      )}
    </main>
  );
}
