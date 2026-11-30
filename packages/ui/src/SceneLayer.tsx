/**
 * SceneLayer: renders the current scene background image and applies
 * fx class names (glitch, flicker, shake) as CSS animation classes.
 * The engine provides opaque fx strings; this component maps each one
 * to a CSS class `gk-fx-<name>`.
 */
import type { Assets, Scene } from "@grimoire/engine";

interface SceneLayerProps {
  scene: Scene | null;
  assets: Assets | undefined;
  baseUrl?: string;
}

export function SceneLayer({ scene, assets, baseUrl = "" }: SceneLayerProps) {
  if (!scene) return null;

  const imageSrc = scene.image
    ? assets?.images?.[scene.image]
    : undefined;

  const fxClasses = (scene.fx ?? [])
    .map((name) => `gk-fx-${name}`)
    .join(" ");

  return (
    <div
      className={`gk-scene absolute inset-0 ${fxClasses}`}
      aria-hidden
    >
      {imageSrc && (
        <img
          src={`${baseUrl}${imageSrc}`}
          alt=""
          className="size-full object-cover"
        />
      )}
    </div>
  );
}
