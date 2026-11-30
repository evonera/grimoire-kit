/**
 * SpriteLayer: speaker sprites standing on the scene, between the backdrop
 * and the textbox. A speaker with a sprite walks on when they first talk
 * (fade + slide), stays while the scene lasts (up to two at once), and is
 * dimmed while someone else speaks. A speaker without a sprite changes
 * nothing. Sprites sit behind the textbox, so they never cover the nameplate.
 */
import { useState } from "react";

interface SpriteLayerProps {
  /** Speaker display name -> sprite URL path (before `baseUrl`). */
  sprites: Record<string, string>;
  /** Display name of the current line's speaker, if any. */
  speaker: string | undefined;
  /** Changes when the scene changes: the cast starts empty again. */
  resetKey: string;
  baseUrl?: string;
}

const MAX_CAST = 2;

export function SpriteLayer({ sprites, speaker, resetKey, baseUrl = "" }: SpriteLayerProps) {
  const spoken = speaker && sprites[speaker] ? speaker : undefined;
  const [cast, setCast] = useState<{ reset: string; names: string[] }>({ reset: resetKey, names: spoken ? [spoken] : [] });
  if (cast.reset !== resetKey) {
    setCast({ reset: resetKey, names: spoken ? [spoken] : [] });
  } else if (spoken && !cast.names.includes(spoken)) {
    setCast({ reset: resetKey, names: [...cast.names, spoken].slice(-MAX_CAST) });
  }

  const names = cast.names.filter((n) => sprites[n]);
  if (names.length === 0) return null;
  return (
    <div className="gk-sprites" aria-hidden data-has-active={spoken && names.includes(spoken) ? "true" : undefined}>
      {names.map((n, slot) => (
        <div key={n} className="gk-sprite" data-slot={slot} data-active={n === spoken ? "true" : "false"}>
          <img src={`${baseUrl}${sprites[n]}`} alt="" draggable={false} />
        </div>
      ))}
    </div>
  );
}
