/**
 * Icon: a tiny hand-drawn stroke icon set (24x24 grid, no library, no font,
 * no network). Icons inherit `currentColor` and are hidden from assistive
 * tech; the button that holds one carries the accessible name.
 */
import type { ReactNode } from "react";

export type IconName =
  | "back" | "history" | "skip" | "auto" | "save" | "load" | "settings"
  | "map" | "close" | "volume" | "play" | "chevron" | "unlock";

const PATHS: Record<IconName, ReactNode> = {
  back: <path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 5 5v1" />,
  history: <path d="M5 5h14M5 10h14M5 15h9M5 20h6" />,
  skip: <path d="M4 6l7 6-7 6zM13 6l7 6-7 6z" />,
  auto: <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5M12 8v4l3 2" />,
  save: <path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" />,
  load: <path d="M4 7a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM12 11v6M9 14l3 3 3-3" />,
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  map: <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  volume: <path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" />,
  play: <path d="M7 5v14l12-7z" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  unlock: <path d="M7 11V8a5 5 0 0 1 9.6-2M5 11h14v9H5zM12 14.5v2.5" />,
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="gk-icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
