/**
 * SettingsPanel: text speed, mute, skip (fast-forward through lines).
 */
interface SettingsPanelProps {
  charsPerSec: number;
  onCharsPerSec: (v: number) => void;
  muted: boolean;
  onMuted: (v: boolean) => void;
  skip: boolean;
  onSkip: (v: boolean) => void;
}

export function SettingsPanel({ charsPerSec, onCharsPerSec, muted, onMuted, skip, onSkip }: SettingsPanelProps) {
  return (
    <div aria-label="Settings" className="gk-panel gk-settings">
      <label className="gk-settings__speed">
        Speed
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={charsPerSec}
          onChange={(e) => onCharsPerSec(Number(e.target.value))}
          aria-label="Text speed, characters per second"
        />
        <span className="gk-settings__value">{charsPerSec} c/s</span>
      </label>
      <button type="button" className="gk-btn" aria-pressed={muted} onClick={() => onMuted(!muted)}>
        {muted ? "Unmute" : "Mute"}
      </button>
      <button type="button" className="gk-btn" aria-pressed={skip} onClick={() => onSkip(!skip)}>
        Skip {skip ? "on" : "off"}
      </button>
    </div>
  );
}
