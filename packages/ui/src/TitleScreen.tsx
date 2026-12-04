/**
 * TitleScreen: full-screen panel shown before the engine starts.
 * The Begin / Continue click is the user gesture that lets audio play.
 */
import { cssUrl } from "./cssUrl.ts";
import { useEffect, useRef } from "react";
import { Icon } from "./icons.tsx";

export interface IntroConfig {
  title: string;
  tagline?: string;
  credit?: string;
  beginLabel?: string;
  continueLabel?: string;
}

interface TitleScreenProps {
  intro: IntroConfig;
  canContinue: boolean;
  onBegin: () => void;
  onContinue: () => void;
  /** URL of a backdrop image (the first scene) drawn under a dark overlay. */
  backdrop?: string;
  /** When given, a small Settings button shows in the corner. */
  onSettings?: () => void;
}

export function TitleScreen({ intro, canContinue, onBegin, onContinue, backdrop, onSettings }: TitleScreenProps) {
  const beginRef = useRef<HTMLButtonElement>(null);
  useEffect(() => beginRef.current?.focus(), []);

  // Enter / Space begin even when focus is elsewhere (buttons handle their own).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el?.closest(".gk-overlay")) return; // a panel is open on top of the title
      if ((e.key === " " || e.key === "Enter") && el?.tagName !== "BUTTON") {
        e.preventDefault();
        onBegin();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBegin]);

  return (
    <div className="gk-title" role="dialog" aria-modal="true" aria-labelledby="gk-title-h">
      {backdrop && <div className="gk-title__bg" aria-hidden style={{ backgroundImage: cssUrl(backdrop) }} />}
      {onSettings && (
        <button type="button" className="gk-iconbtn gk-title__settings" onClick={onSettings} aria-label="Settings" title="Settings">
          <Icon name="settings" />
        </button>
      )}
      <h1 id="gk-title-h" className="gk-title__name">{intro.title}</h1>
      {intro.tagline && <p className="gk-title__tagline">{intro.tagline}</p>}
      <div className="gk-title__actions">
        <button ref={beginRef} type="button" className="gk-btn gk-btn--primary gk-title__btn" onClick={onBegin}>
          {intro.beginLabel ?? "Begin"}
        </button>
        {canContinue && (
          <button type="button" className="gk-btn gk-title__btn" onClick={onContinue}>
            {intro.continueLabel ?? "Continue"}
          </button>
        )}
      </div>
      {intro.credit && <p className="gk-title__credit">{intro.credit}</p>}
    </div>
  );
}
