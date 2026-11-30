/**
 * ChoiceMenu: the visible choices as centred cards over a dimmed scene.
 * The engine has already filtered them by their `if` conditions; `unlocked`
 * marks the ones that only exist because a condition holds.
 * Number keys 1-9 are handled by GrimoirePlayer; focus moves to the first
 * choice when the choices become visible. While `visible` is false the
 * menu keeps its height (no layout jump) but is hidden from sight, focus
 * and assistive tech.
 */
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { ChoiceView } from "./useEngine.ts";
import { Icon } from "./icons.tsx";

interface ChoiceMenuProps {
  choices: ChoiceView[] | null;
  onChoose: (index: number) => void;
  visible?: boolean;
  /** Engine choice indexes that are shown because a condition held. */
  unlocked?: ReadonlySet<number>;
}

export function ChoiceMenu({ choices, onChoose, visible = true, unlocked }: ChoiceMenuProps) {
  const first = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (visible && choices && choices.length > 0) first.current?.focus({ preventScroll: true });
  }, [choices, visible]);

  if (!choices || choices.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Choices"
      className="gk-choices"
      data-visible={visible ? "true" : "false"}
      aria-hidden={visible ? undefined : true}
      style={visible ? undefined : { visibility: "hidden" }}
    >
      {choices.map((c, i) => (
        <button
          key={c.index}
          ref={i === 0 ? first : undefined}
          type="button"
          onClick={() => onChoose(c.index)}
          className="gk-choice"
          style={{ "--gk-i": i } as CSSProperties}
          tabIndex={visible ? undefined : -1}
        >
          {i < 9 && <span className="gk-choice__key" aria-hidden>{i + 1}</span>}
          <span className="gk-choice__text">{c.text}</span>
          {unlocked?.has(c.index) && (
            <span className="gk-choice__mark" title="Unlocked by something you did">
              <Icon name="unlock" size={16} />
              <span className="gk-sr">Unlocked by something you did</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
