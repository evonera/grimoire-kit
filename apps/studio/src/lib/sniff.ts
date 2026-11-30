/**
 * Magic-byte sniffing. The browser's `file.type` and the file name are never trusted.
 * "svg" and "unknown" exist only so the UI can give a clear refusal message.
 */
export type Sniffed = "png" | "jpeg" | "webp" | "mp3" | "ogg" | "svg" | "unknown";

const ascii = (b: Uint8Array, from: number, len: number): string =>
  String.fromCharCode(...b.subarray(from, from + len));

export function sniff(bytes: Uint8Array): Sniffed {
  const b1 = bytes[1] ?? 0;
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && b1 === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === "OggS") return "ogg";
  if (bytes.length >= 3 && ascii(bytes, 0, 3) === "ID3") return "mp3";
  // Bare MPEG audio frame: 11 sync bits, then a valid layer (not 00) and version (not 01).
  if (bytes.length >= 4 && bytes[0] === 0xff && (b1 & 0xe0) === 0xe0 && ((b1 >> 1) & 3) !== 0 && ((b1 >> 3) & 3) !== 1) return "mp3";
  // Text sniff so the UI can say "SVG" clearly. Looks only at the head.
  const head = ascii(bytes, 0, Math.min(bytes.length, 1024)).toLowerCase();
  if (head.includes("<svg")) return "svg";
  return "unknown";
}

export const MIME: Record<Exclude<Sniffed, "svg" | "unknown">, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
};
