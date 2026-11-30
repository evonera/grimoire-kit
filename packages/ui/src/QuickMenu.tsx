/**
 * QuickMenu: small, quiet icon buttons along the bottom edge of the textbox.
 * Labels show on wide screens; on narrow ones only the icon stays and the
 * `aria-label` names the button.
 */
import type { ReactNode } from "react";
import { Icon } from "./icons.tsx";
import type { IconName } from "./icons.tsx";

export interface QuickItem {
  id: string;
  icon: IconName;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  title?: string;
}

export function QuickMenu({ items, trailing }: { items: QuickItem[]; trailing?: ReactNode }) {
  return (
    <div className="gk-quick" role="toolbar" aria-label="Player controls" onClick={(e) => e.stopPropagation()}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className="gk-quick__btn"
          onClick={it.onClick}
          aria-pressed={it.pressed}
          aria-label={it.label}
          disabled={it.disabled}
          title={it.title ?? it.label}
        >
          <Icon name={it.icon} size={18} />
          <span className="gk-quick__label">{it.label}</span>
        </button>
      ))}
      {trailing}
    </div>
  );
}
