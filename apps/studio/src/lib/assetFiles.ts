/** Browser side of uploads: read bytes, sniff, decode, and build a data URL. */
import { checkDimensions, checkUpload } from "./upload.ts";
import type { AssetKind } from "./limits.ts";

export type ReadResult = { ok: true; dataUrl: string; bytes: number } | { ok: false; message: string };

const toBase64 = (buf: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
};

export async function readAssetFile(file: File, kind: AssetKind): Promise<ReadResult> {
  const buf = new Uint8Array(await file.arrayBuffer());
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
