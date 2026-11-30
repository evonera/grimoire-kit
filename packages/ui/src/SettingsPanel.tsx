/**
 * SettingsPanel: text, Auto and audio settings. Every value is owned by the
 * caller (GrimoirePlayer persists them under `gk:`). Optional groups are
 * skipped when their props are not passed, so older callers keep working.
 */
import type { CSSProperties } from "react";
import { AUTO_SPEED_MAX, AUTO_SPEED_MIN, TEXT_SIZE_LABELS } from "./settings.ts";

interface SettingsPanelProps {
  charsPerSec: number;
  onCharsPerSec: (v: number) => void;
  muted: boolean;
  onMuted: (v: boolean) => void;
  skip: boolean;
  onSkip: (v: boolean) => void;
  auto?: boolean;
  onAuto?: (v: boolean) => void;
  autoSpeed?: number;
  onAutoSpeed?: (v: number) => void;
  /** Volumes as 0..100. */
  volumes?: { master: number; music: number; sfx: number };
  onVolume?: (kind: "master" | "music" | "sfx", v: number) => void;
  reduceMotion?: boolean;
  onReduceMotion?: (v: boolean) => void;
  textSize?: number;
  onTextSize?: (v: number) => void;
}

interface SliderProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  text: string;
}

function Slider({ label, min, max, step, value, onChange, text }: SliderProps) {
  return (
    <label className="gk-field">
      <span className="gk-field__label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--gk-fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
      />
      <span className="gk-field__value">{text}</span>
    </label>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="gk-field gk-switch" onClick={() => onChange(!on)}>
      <span className="gk-field__label">{label}</span>
      <span className="gk-switch__track" aria-hidden><span className="gk-switch__thumb" /></span>
      <span className="gk-field__value">{on ? "On" : "Off"}</span>
    </button>
  );
}

export function SettingsPanel(p: SettingsPanelProps) {
  const { volumes, onVolume } = p;
  return (
    <div aria-label="Settings" className="gk-settings">
      <section className="gk-group" aria-label="Text">
        <h3 className="gk-group__title">Text</h3>
        <Slider label="Text speed" min={10} max={100} step={5} value={p.charsPerSec} onChange={p.onCharsPerSec} text={`${p.charsPerSec} c/s`} />
        {p.onAutoSpeed && (
          <Slider
            label="Auto speed"
            min={AUTO_SPEED_MIN}
            max={AUTO_SPEED_MAX}
            step={1}
            value={p.autoSpeed ?? 5}
            onChange={p.onAutoSpeed}
            text={`${p.autoSpeed ?? 5} / ${AUTO_SPEED_MAX}`}
          />
        )}
        {p.onTextSize && (
          <div className="gk-field" role="group" aria-label="Text size">
            <span className="gk-field__label">Text size</span>
            <div className="gk-seg">
              {TEXT_SIZE_LABELS.map((l, i) => (
                <button key={l} type="button" className="gk-seg__btn" aria-pressed={(p.textSize ?? 0) === i} onClick={() => p.onTextSize?.(i)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        )}
        {p.onAuto && <Toggle label="Auto" on={p.auto ?? false} onChange={p.onAuto} />}
        <Toggle label="Skip" on={p.skip} onChange={p.onSkip} />
      </section>

      <section className="gk-group" aria-label="Sound">
        <h3 className="gk-group__title">Sound</h3>
        <Toggle label="Mute" on={p.muted} onChange={p.onMuted} />
        {volumes && onVolume && (
          <>
            <Slider label="Master" min={0} max={100} step={5} value={volumes.master} onChange={(v) => onVolume("master", v)} text={`${volumes.master}%`} />
            <Slider label="Music" min={0} max={100} step={5} value={volumes.music} onChange={(v) => onVolume("music", v)} text={`${volumes.music}%`} />
            <Slider label="Effects" min={0} max={100} step={5} value={volumes.sfx} onChange={(v) => onVolume("sfx", v)} text={`${volumes.sfx}%`} />
          </>
        )}
      </section>

      {p.onReduceMotion && (
        <section className="gk-group" aria-label="Motion">
          <h3 className="gk-group__title">Motion</h3>
          <Toggle label="Reduce motion" on={p.reduceMotion ?? false} onChange={p.onReduceMotion} />
        </section>
      )}
    </div>
  );
}
