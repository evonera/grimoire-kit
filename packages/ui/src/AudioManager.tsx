/**
 * AudioManager: thin React wrapper over HTMLAudioElement.
 * No external audio library. Music is compared by resolved URL so the
 * same track keeps playing across scenes; sfx are fire-and-forget clones
 * so they can overlap. Until the first user gesture unlocks audio, a
 * small "Tap to enable sound" button is shown.
 */
import { useEffect, useRef, useState } from "react";
import { shouldPlaySfx } from "./sfx.ts";
import { Icon } from "./icons.tsx";

interface AudioManagerProps {
  musicSrc: string | undefined;
  /** Trigger from `sfxTrigger`: `sfxSrc` plays once each time it changes to a new non-null value. */
  sfxKey: string | null;
  sfxSrc: string | undefined;
  muted: boolean;
  /** Volumes 0..1 (default 1). Music and effects are scaled by their own level. */
  musicVolume?: number;
  sfxVolume?: number;
}

const resolve = (src: string) => new URL(src, document.baseURI).href;

export function AudioManager({ musicSrc, sfxKey, sfxSrc, muted, musicVolume = 1, sfxVolume = 1 }: AudioManagerProps) {
  const musicEl = useRef<HTMLAudioElement | null>(null);
  const [blocked, setBlocked] = useState(false);

  const tryPlay = () => {
    const el = musicEl.current;
    if (!el || !el.src || muted) return;
    el.play().then(() => setBlocked(false), (e: unknown) => setBlocked(e instanceof DOMException && e.name === "NotAllowedError"));
  };

  useEffect(() => {
    if (musicEl.current === null) {
      const el = new Audio();
      el.loop = true;
      musicEl.current = el;
    }
    const el = musicEl.current;
    el.muted = muted;
    if (!musicSrc) { el.pause(); setBlocked(false); return; }
    const start = () => {
      const url = resolve(musicSrc);
      if (el.src !== url) el.src = url;
      if (muted) el.pause();
      else el.play().then(() => setBlocked(false), (e: unknown) => setBlocked(e instanceof DOMException && e.name === "NotAllowedError"));
    };
    // Firefox holds the window load event while a refused-autoplay track sits half-loaded (the tab keeps
    // its loading spinner), so the first track waits for load.
    if (document.readyState === "complete") { start(); return; }
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, [musicSrc, muted]);

  // Autoplay was refused: the first gesture of any kind unlocks it.
  useEffect(() => {
    if (!blocked) return;
    const unlock = () => tryPlay();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocked]);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const lastSfx = useRef<string | null>(null);
  useEffect(() => {
    const play = shouldPlaySfx(lastSfx.current, sfxKey);
    lastSfx.current = sfxKey;
    if (!play || !sfxSrc || mutedRef.current) return;
    const fire = () => {
      const el = new Audio(resolve(sfxSrc));
      el.volume = Math.min(1, Math.max(0, sfxVol.current));
      el.play().catch(() => { /* locked or missing: sfx are optional */ });
    };
    // Same Firefox load-event reason as the music above.
    if (document.readyState === "complete") { fire(); return; }
    window.addEventListener("load", fire, { once: true });
    return () => window.removeEventListener("load", fire);
  }, [sfxKey, sfxSrc]);

  const sfxVol = useRef(sfxVolume);
  sfxVol.current = sfxVolume;
  useEffect(() => {
    if (musicEl.current) musicEl.current.volume = Math.min(1, Math.max(0, musicVolume));
  }, [musicVolume, musicSrc]);

  useEffect(() => () => musicEl.current?.pause(), []);

  if (!blocked || muted) return null;
  return (
    <button type="button" className="gk-sound-prompt" onClick={tryPlay}>
      <Icon name="volume" size={16} />
      <span>Tap to enable sound</span>
    </button>
  );
}
