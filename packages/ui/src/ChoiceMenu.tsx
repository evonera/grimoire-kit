/**
 * ChoiceMenu: renders the currently visible choices.
 * The engine has already filtered them by their `if` conditions;
 * this component only displays what the choices event lists.
 */
import type { ChoiceView } from "./useEngine.ts";

interface ChoiceMenuProps {
  choices: ChoiceView[] | null;
  onChoose: (index: number) => void;
}

export function ChoiceMenu({ choices, onChoose }: ChoiceMenuProps) {
  if (!choices || choices.length === 0) return null;
  return (
    <div
      role="menu"
      aria-label="Choices"
      className="mx-auto flex w-full max-w-3xl flex-col gap-3"
    >
      {choices.map((c) => (
        <button
          key={c.index}
          type="button"
          role="menuitem"
          onClick={() => onChoose(c.index)}
          className="rounded-lg border px-5 py-3 text-left text-base transition-transform hover:translate-x-1"
          style={{
            background: "var(--gk-choice-bg)",
            color: "var(--gk-choice-text)",
            borderColor: "var(--gk-accent)",
          }}
        >
          {c.text}
        </button>
      ))}
    </div>
  );
}
