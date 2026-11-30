import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs tool without types
import * as g from "./gen-audio.mjs";

const keys: string[] = Object.keys(g.SOUNDS);
const loops = ["ambient_low", "ambient_dread", "wind"];
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const cache = new Map<string, Float64Array>();
const get = (k: string): Float64Array => {
  if (!cache.has(k)) cache.set(k, g.render(k));
  return cache.get(k)!;
};

describe("gen-audio", () => {
  it("has the seven sounds the story declares", () => {
    expect(keys.sort()).toEqual(["ambient_dread", "ambient_low", "creak", "kettle", "music_box", "whisper", "wind"]);
  });

  it("is deterministic: two renders give identical SHA-256", () => {
    for (const k of keys) {
      const a = sha(g.encodeWav(g.render(k), g.SOUNDS[k].rate));
      const b = sha(g.encodeWav(g.render(k), g.SOUNDS[k].rate));
      expect(a).toBe(b);
    }
  });

  it("writes a valid WAV header with consistent sizes", () => {
    for (const k of keys) {
      const buf: Buffer = g.encodeWav(get(k), g.SOUNDS[k].rate);
      expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
      expect(buf.toString("ascii", 8, 16)).toBe("WAVEfmt ");
      expect(buf.toString("ascii", 36, 40)).toBe("data");
      expect(buf.readUInt32LE(4)).toBe(buf.length - 8);
      expect(buf.readUInt32LE(40)).toBe(buf.length - 44);
      expect(buf.length).toBe(g.wavBytes(k));
      const w = g.decodeWav(buf);
      expect([w.channels, w.bits]).toEqual([1, 16]);
    }
  });

  it("keeps samples in range, unclipped, near-zero DC, at the target peak", () => {
    for (const k of keys) {
      const x = get(k);
      const peak = g.peakOf(x);
      expect(peak).toBeLessThan(0.9);
      expect(Number.isFinite(peak)).toBe(true);
      const target = g.SOUNDS[k].kind === "music" ? -18 : -9;
      expect(20 * Math.log10(peak)).toBeLessThanOrEqual(target + 0.5);
      let mean = 0;
      for (const v of x) mean += v;
      expect(Math.abs(mean / x.length)).toBeLessThan(0.001);
    }
  });

  it("loops without a click: first and last 10 ms join smoothly", () => {
    for (const k of loops) {
      const x = get(k);
      const rate = g.SOUNDS[k].rate;
      const w = Math.round(rate * 0.01);
      let maxStep = 0;
      for (let i = 1; i < x.length; i++) maxStep = Math.max(maxStep, Math.abs(x[i] - x[i - 1]));
      const seam = Math.abs(x[0] - x[x.length - 1]);
      // the jump across the loop point is no bigger than the largest step inside the track
      expect(seam).toBeLessThanOrEqual(maxStep * 1.5 + 1e-4);
      let head = 0, tail = 0;
      for (let i = 0; i < w; i++) { head += Math.abs(x[i]); tail += Math.abs(x[x.length - 1 - i]); }
      expect(Math.abs(head - tail) / w).toBeLessThan(0.02);
    }
  });

  it("fades one-shots to silence at both ends", () => {
    for (const k of ["creak", "whisper", "kettle", "music_box"]) {
      const x = get(k);
      expect(Math.abs(x[0])).toBeLessThan(0.01);
      expect(Math.abs(x[x.length - 1])).toBeLessThan(0.01);
    }
  });

  it("stays under 1.5 MB in total", () => {
    const total = keys.reduce((s, k) => s + g.wavBytes(k), 0);
    expect(total).toBeLessThan(1_500_000);
  });

  it("--dry-run writes nothing", () => {
    const dir = mkdtempSync(join(tmpdir(), "gen-audio-"));
    const out = join(dir, "audio");
    const lines: string[] = [];
    g.main(["--dry-run", "--out", out], (l: string) => lines.push(l));
    expect(existsSync(out)).toBe(false);
    expect(readdirSync(dir)).toEqual([]);
    expect(lines.length).toBe(keys.length + 1);
  });

  it("--only writes just the named files", () => {
    const out = join(mkdtempSync(join(tmpdir(), "gen-audio-")), "audio");
    g.main(["--only", "creak,wind", "--out", out], () => {});
    expect(readdirSync(out).sort()).toEqual(["creak.wav", "wind.wav"]);
  });
});
