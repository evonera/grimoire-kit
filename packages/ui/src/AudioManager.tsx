/**
 * AudioManager: thin React wrapper over HTMLAudioElement.
 * No external audio library — under 60 lines.
 */
import { useEffect, useRef } from "react";

interface AudioManagerProps {
  musicSrc: string | undefined;
  sfxSrc: string | undefined;
  muted: boolean;
}

export function AudioManager({ musicSrc, sfxSrc, muted }: AudioManagerProps): null {
  const musicEl = useRef<HTMLAudioElement | null>(null);
  const sfxEl = useRef<HTMLAudioElement | null>(null);

  // Lazy-create music element
  if (musicEl.current === null && typeof window !== "undefined") {
    const el = new Audio();
    el.loop = true;
    musicEl.current = el;
  }

  // Lazy-create sfx element
  if (sfxEl.current === null && typeof window !== "undefined") {
    sfxEl.current = new Audio();
  }

  useEffect(() => {
    const el = musicEl.current;
    if (!el) return;
    el.muted = muted;
    if (!musicSrc) { el.pause(); return; }
    if (el.src !== musicSrc && !el.src.endsWith(musicSrc)) {
      el.src = musicSrc;
    }
    if (!muted) el.play().catch(() => { /* autoplay policy */ });
    else el.pause();
  }, [musicSrc, muted]);

  useEffect(() => {
    const el = sfxEl.current;
    if (!el || !sfxSrc || muted) return;
    el.pause();
    el.src = sfxSrc;
    el.currentTime = 0;
    el.play().catch(() => { /* ignore sfx errors */ });
  }, [sfxSrc, muted]);

  useEffect(() => {
    return () => {
      musicEl.current?.pause();
    };
  }, []);

  return null;
}
