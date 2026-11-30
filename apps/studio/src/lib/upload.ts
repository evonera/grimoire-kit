import { LIMITS, type AssetKind } from "./limits.ts";
import { MIME, sniff } from "./sniff.ts";

export type UploadCheck = { ok: true; mime: string } | { ok: false; message: string };

const mb = (n: number): string => `${(n / 1024 / 1024).toFixed(0)} MB`;

const ALLOWED: Record<AssetKind, string[]> = {
  background: ["png", "jpeg", "webp"],
  sprite: ["png", "webp"],
  music: ["mp3", "ogg"],
  sfx: ["mp3", "ogg"],
};

const NICE: Record<AssetKind, string> = {
  background: "PNG, JPG or WebP",
  sprite: "PNG or WebP",
  music: "MP3 or OGG",
  sfx: "MP3 or OGG",
};

/** Check type (by magic bytes) and size before decoding. `head` is the first bytes of the file. */
export function checkUpload(kind: AssetKind, size: number, head: Uint8Array): UploadCheck {
  const found = sniff(head);
  if (found === "svg") return { ok: false, message: "SVG files are not accepted: they can carry scripts. Use PNG, JPG or WebP." };
  if (found === "unknown") return { ok: false, message: `This file is not a supported type. Use ${NICE[kind]}.` };
  if (!ALLOWED[kind].includes(found)) return { ok: false, message: `${found.toUpperCase()} is not allowed here. Use ${NICE[kind]}.` };
  if (size === 0) return { ok: false, message: "File is empty." };
  const max = kind === "background" ? LIMITS.background.bytes : kind === "sprite" ? LIMITS.sprite.bytes : LIMITS.audio.bytes;
  if (size > max) return { ok: false, message: `This file is ${(size / 1024 / 1024).toFixed(1)} MB. The limit here is ${mb(max)}.` };
  return { ok: true, mime: MIME[found as keyof typeof MIME] };
}

/** Check decoded image dimensions. Returns a refusal, or null when fine. */
export function checkDimensions(kind: "background" | "sprite", width: number, height: number): UploadCheck | null {
  const lim = kind === "background" ? LIMITS.background : LIMITS.sprite;
  if (width > lim.width || height > lim.height) {
    return { ok: false, message: `Image is ${width}x${height}; the limit is ${lim.width}x${lim.height}.` };
  }
  return null;
}
