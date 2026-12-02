/** Browser side of uploads: read bytes, sniff, decode, and build a data URL. */
import { checkDimensions, checkUpload } from "./upload.ts";
import { LIMITS } from "./limits.ts";
import type { AssetKind } from "./limits.ts";

export type ReadResult = { ok: true; dataUrl: string; bytes: number } | { ok: false; message: string };

const toBase64 = (buf: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
};

/** The checks every asset passes, whatever its source: magic bytes, size, decode, dimensions. */
export async function checkAssetBytes(buf: Uint8Array<ArrayBuffer>, kind: AssetKind): Promise<ReadResult> {
  // Size is judged on the real bytes, not on file.size or file.type.
  const checked = checkUpload(kind, buf.length, buf.subarray(0, 1024));
  if (!checked.ok) return checked;
  if (kind === "background" || kind === "sprite") {
    try {
      const bmp = await createImageBitmap(new Blob([buf], { type: checked.mime }));
      const w = bmp.width;
      const h = bmp.height;
      bmp.close();
      const dim = checkDimensions(kind, w, h);
      if (dim && !dim.ok) return dim;
    } catch {
      return { ok: false, message: "This image could not be decoded. It may be corrupt." };
    }
  }
  return { ok: true, dataUrl: `data:${checked.mime};base64,${toBase64(buf)}`, bytes: buf.length };
}

export async function readAssetFile(file: File, kind: AssetKind): Promise<ReadResult> {
  return checkAssetBytes(new Uint8Array(await file.arrayBuffer()), kind);
}

/** Bytes of a base64 data URL, or null when it is not one. */
export function dataUrlBytes(dataUrl: string): Uint8Array<ArrayBuffer> | null {
  const m = /^data:[^;,]+;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  try {
    const bin = atob(m[1] as string);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/**
 * A generated image, brought within the Studio's limits and then put through
 * the same checks as an upload. Too big (pixels or bytes): it is redrawn
 * smaller or re-encoded as WebP (keeps transparency) before the checks.
 */
export async function acceptGenerated(dataUrl: string, kind: "background" | "sprite"): Promise<ReadResult> {
  const raw = dataUrlBytes(dataUrl);
  if (!raw) return { ok: false, message: "The provider did not return an image." };
  const first = await checkAssetBytes(raw, kind);
  if (first.ok) return first;
  const lim = kind === "background" ? LIMITS.background : LIMITS.sprite;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(new Blob([raw]));
  } catch {
    return first; // not an image at all: report the original refusal
  }
  const scale = Math.min(1, lim.width / bmp.width, lim.height / bmp.height);
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  for (const quality of [0.9, 0.8, 0.65]) {
    const blob = await canvas.convertToBlob({ type: "image/webp", quality });
    const res = await checkAssetBytes(new Uint8Array(await blob.arrayBuffer()), kind);
    if (res.ok) return res;
  }
  return first;
}

/** A generated sound clip, put through the same checks as an upload (magic bytes: MP3 or OGG only, and the 3 MB cap). */
export async function acceptGeneratedAudio(dataUrl: string, kind: "music" | "sfx"): Promise<ReadResult> {
  const raw = dataUrlBytes(dataUrl);
  if (!raw) return { ok: false, message: "The provider did not return a sound file." };
  const t = String.fromCharCode(...raw.subarray(0, 12));
  if (t.startsWith("RIFF") && t.slice(8, 12) === "WAVE") return { ok: false, message: "The model returned a WAV file. The Studio takes only MP3 or OGG." };
  return checkAssetBytes(raw, kind);
}
