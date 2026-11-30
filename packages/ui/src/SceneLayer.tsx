/**
 * SceneLayer: the current scene background, full-viewport and behind the
 * UI. fx names are opaque strings mapped to CSS classes `gk-fx-<name>`;
 * apps decide what each one looks like.
 */
import type { Assets, Scene } from "@grimoire/engine";

interface SceneLayerProps {
  scene: Scene | null;
  assets: Assets | undefined;
  baseUrl?: string;
}

export function SceneLayer({ scene, assets, baseUrl = "" }: SceneLayerProps) {
  if (!scene) return null;
  const imageSrc = scene.image ? assets?.images?.[scene.image] : undefined;
  const fx = (scene.fx ?? []).map((name) => `gk-fx-${name}`).join(" ");
  return (
    <div
      className={`gk-scene ${fx}`}
      aria-hidden
      style={imageSrc ? { backgroundImage: `url("${baseUrl}${imageSrc}")` } : undefined}
    />
  );
}
