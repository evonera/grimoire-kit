/**
 * ChoiceMenu: renders the currently visible choices as full-width buttons.
 * The engine has already filtered them by their `if` conditions.
 * Number keys 1-9 are handled by GrimoirePlayer; focus moves to the first
 * choice when the choices become visible. While `visible` is false the
 * menu keeps its height (no layout jump) but is hidden from sight, focus
 * and assistive tech.
 */
import { useEffect, useRef } from "react";
import type { ChoiceView } from "./useEngine.ts";

interface ChoiceMenuProps {
  choices: ChoiceView[] | null;
  onChoose: (index: number) => void;
  visible?: boolean;
}

export function ChoiceMenu({ choices, onChoose, visible = true }: ChoiceMenuProps) {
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
          tabIndex={visible ? undefined : -1}
        >
          {i < 9 && <span className="gk-choice__key" aria-hidden>{i + 1}</span>}
          {c.text}
        </button>
      ))}
    </div>
  );
}
