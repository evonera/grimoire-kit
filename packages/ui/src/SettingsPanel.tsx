/**
 * SettingsPanel: text speed slider, mute toggle, skip (auto-advance) toggle.
 */
import type { CSSProperties } from "react";

interface SettingsPanelProps {
  charsPerSec: number;
  onCharsPerSec: (v: number) => void;
  muted: boolean;
  onMuted: (v: boolean) => void;
  skip: boolean;
  onSkip: (v: boolean) => void;
}

export function SettingsPanel({
  charsPerSec,
  onCharsPerSec,
  muted,
  onMuted,
  skip,
  onSkip,
}: SettingsPanelProps) {
  const btn = (active: boolean): CSSProperties => ({
    background: active ? "var(--gk-accent)" : "var(--gk-choice-bg)",
    color: active ? "var(--gk-bg)" : "var(--gk-choice-text)",
    borderColor: "var(--gk-accent)",
  });

  return (
    <div
      aria-label="Settings"
      className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
      style={{
        background: "var(--gk-panel)",
        borderColor: "var(--gk-accent)",
        color: "var(--gk-text)",
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        Speed
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={charsPerSec}
          onChange={(e) => onCharsPerSec(Number(e.target.value))}
          aria-label="Text speed, characters per second"
          style={{ accentColor: "var(--gk-accent)" }}
        />
        <span className="w-14 tabular-nums">{charsPerSec} c/s</span>
      </label>
      <button
        type="button"
        onClick={() => onMuted(!muted)}
        aria-pressed={muted}
        className="rounded-md border px-3 py-1 text-sm"
        style={btn(muted)}
      >
        {muted ? "Unmute" : "Mute"}
      </button>
      <button
        type="button"
        onClick={() => onSkip(!skip)}
        aria-pressed={skip}
        className="rounded-md border px-3 py-1 text-sm"
        style={btn(skip)}
      >
        Auto-advance {skip ? "on" : "off"}
      </button>
    </div>
  );
}
