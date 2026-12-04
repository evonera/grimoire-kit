/**
 * SceneLayer: the current scene background, full-viewport and behind the
 * UI. fx names are opaque strings mapped to CSS classes `gk-fx-<name>`;
 * apps decide what each one looks like.
 *
 * When the backdrop changes, the previous layer stays underneath while the
 * new one fades in (CSS `gk-scene--in`, about 400 ms). With `reduceMotion`
 * the swap is instant.
 */
import { cssUrl } from "./cssUrl.ts";
import { useEffect, useState } from "react";
import type { Assets, Scene } from "@grimoire/engine";

interface SceneLayerProps {
  scene: Scene | null;
  assets: Assets | undefined;
  baseUrl?: string;
  reduceMotion?: boolean;
}

interface Layer {
  id: number;
  sig: string;
  className: string;
  image: string | undefined;
}

export const FADE_MS = 400;

export function SceneLayer({ scene, assets, baseUrl = "", reduceMotion = false }: SceneLayerProps) {
  const imageSrc = scene?.image ? assets?.images?.[scene.image] : undefined;
  const fx = (scene?.fx ?? []).map((name) => `gk-fx-${name}`).join(" ");
  const sig = scene ? `${imageSrc ?? ""}|${fx}` : "";

  const [layers, setLayers] = useState<Layer[]>([]);
  const top = layers[layers.length - 1];
  if (scene && top?.sig !== sig) {
    const next: Layer = { id: (top?.id ?? 0) + 1, sig, className: fx, image: imageSrc };
    // Keep one previous layer for the crossfade, none at all when motion is off.
    setLayers(reduceMotion || !top ? [next] : [top, next]);
  }

  useEffect(() => {
    if (layers.length < 2) return;
    const t = window.setTimeout(() => setLayers((ls) => ls.slice(-1)), FADE_MS + 60);
    return () => window.clearTimeout(t);
  }, [layers]);

  if (!scene) return null;
  return (
    <>
      {layers.map((l, i) => (
        <div
          key={l.id}
          className={`gk-scene ${l.className}${i > 0 ? " gk-scene--in" : ""}`}
          aria-hidden
          style={l.image ? { backgroundImage: cssUrl(`${baseUrl}${l.image}`) } : undefined}
        />
      ))}
    </>
  );
}
