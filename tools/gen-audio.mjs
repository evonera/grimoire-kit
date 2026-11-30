#!/usr/bin/env node
/**
 * gen-audio: deterministic offline synthesiser for The Hollow's music and sfx.
 * Node built-ins only. Mono 16-bit PCM WAV. All noise comes from a seeded
 * PRNG, so two runs give identical bytes. No samples or recordings are used.
 *
 *   node tools/gen-audio.mjs [--only wind,creak] [--out <dir>] [--dry-run] [--report]
 *
 * shortcut: the sounds are hand-tuned DSP, not recordings; swap in recorded
 * audio under the same keys if you want a richer result.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TAU = Math.PI * 2;

// ---------- primitives ----------

/** mulberry32: small seeded PRNG returning [0,1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const noise = (n, rand) => {
  const o = new Float64Array(n);
  for (let i = 0; i < n; i++) o[i] = rand() * 2 - 1;
  return o;
};

export const onePoleLP = (x, fc, rate) => {
  const a = 1 - Math.exp((-TAU * fc) / rate);
  const o = new Float64Array(x.length);
  let y = 0;
  for (let i = 0; i < x.length; i++) o[i] = y += a * (x[i] - y);
  return o;
};

/** RBJ biquad coefficients. type: lp | hp | bp (constant 0 dB peak). */
export function biquadCoefs(type, fc, q, rate) {
  const w = (TAU * Math.min(fc, rate * 0.45)) / rate;
  const cs = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === "lp") { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else if (type === "hp") { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al;
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cs) / a0, (1 - al) / a0];
}

/** Biquad filter. fc/q may be numbers or functions of t (seconds) for sweeps. */
export function biquad(x, type, fc, q, rate) {
  const o = new Float64Array(x.length);
  let z1 = 0, z2 = 0, c = biquadCoefs(type, typeof fc === "function" ? fc(0) : fc, typeof q === "function" ? q(0) : q, rate);
  const dyn = typeof fc === "function" || typeof q === "function";
  for (let i = 0; i < x.length; i++) {
    if (dyn && i % 32 === 0) {
      const t = i / rate;
      c = biquadCoefs(type, typeof fc === "function" ? fc(t) : fc, typeof q === "function" ? q(t) : q, rate);
    }
    const y = c[0] * x[i] + z1;
    z1 = c[1] * x[i] - c[3] * y + z2;
    z2 = c[2] * x[i] - c[4] * y;
    o[i] = y;
  }
  return o;
}

/** ADSR envelope for `n` samples; times in seconds, sustain level 0..1. */
export function adsr(n, rate, a, d, s, r) {
  const o = new Float64Array(n);
  const A = Math.max(1, a * rate), D = Math.max(1, d * rate), R = Math.max(1, r * rate);
  const relStart = n - R;
  for (let i = 0; i < n; i++) {
    let v;
    if (i < A) v = i / A;
    else if (i < A + D) v = 1 - (1 - s) * ((i - A) / D);
    else v = s;
    if (i > relStart) v *= Math.max(0, (n - i) / R);
    o[i] = v;
  }
  return o;
}

export const osc = (n, rate, freq, kind = "sine", phase0 = 0) => {
  const o = new Float64Array(n);
  let ph = phase0;
  for (let i = 0; i < n; i++) {
    const f = typeof freq === "function" ? freq(i / rate) : freq;
    o[i] = kind === "saw" ? 2 * (ph - Math.floor(ph + 0.5)) : Math.sin(TAU * ph);
    ph += f / rate;
  }
  return o;
};

export const mul = (a, b) => { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * (typeof b === "number" ? b : b[i]); return o; };
export const add = (...xs) => { const o = new Float64Array(Math.max(...xs.map((x) => x.length))); for (const x of xs) for (let i = 0; i < x.length; i++) o[i] += x[i]; return o; };
export const fn = (n, rate, f) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = f(i / rate, i); return o; };

/** Schroeder-style reverb: 4 damped combs plus 2 allpasses, mixed with the dry signal. */
export function reverb(x, rate, wet = 0.25, fb = 0.78) {
  const sc = rate / 44100;
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ buf: new Float64Array(Math.round(d * sc)), i: 0, lp: 0 }));
  const aps = [225, 556].map((d) => ({ buf: new Float64Array(Math.round(d * sc)), i: 0 }));
  const o = new Float64Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp += 0.45 * (y - c.lp);
      c.buf[c.i] = x[n] + fb * c.lp;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    s *= 0.25;
    for (const a of aps) {
      const y = a.buf[a.i];
      const v = s + 0.5 * y;
      a.buf[a.i] = v;
      a.i = (a.i + 1) % a.buf.length;
      s = y - 0.5 * v;
    }
    o[n] = x[n] * (1 - wet) + s * wet;
  }
  return o;
}

/** Linear fade in/out in seconds. Mutates and returns x. */
export function fade(x, rate, inSec, outSec) {
  const a = Math.round(inSec * rate), b = Math.round(outSec * rate);
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
  for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** Make a seamless loop of length n from a buffer of length n + xf (tail crossfaded into head). */
export function loopify(b, n) {
  const xf = b.length - n;
  const o = b.slice(0, n);
  for (let i = 0; i < xf; i++) { const w = i / xf; o[i] = b[i] * w + b[n + i] * (1 - w); }
  return o;
}

export function removeDC(x) {
  let m = 0;
  for (const v of x) m += v;
  m /= x.length;
  for (let i = 0; i < x.length; i++) x[i] -= m;
  return x;
}

export const dbToLin = (db) => 10 ** (db / 20);
export const peakOf = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };
export function normalize(x, peakDb) {
  const g = dbToLin(peakDb) / (peakOf(x) || 1);
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}

// ---------- WAV ----------

export function encodeWav(x, rate) {
  const n = x.length, buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  return buf;
}

/** Parse a mono 16-bit WAV from encodeWav; throws on a bad header. */
export function decodeWav(buf) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw new Error("not RIFF/WAVE");
  const rate = buf.readUInt32LE(24), dataLen = buf.readUInt32LE(40);
  if (buf.readUInt32LE(4) !== buf.length - 8 || dataLen !== buf.length - 44) throw new Error("inconsistent sizes");
  const s = new Float64Array(dataLen / 2);
  for (let i = 0; i < s.length; i++) s[i] = buf.readInt16LE(44 + i * 2) / 32768;
  return { rate, samples: s, channels: buf.readUInt16LE(22), bits: buf.readUInt16LE(34) };
}

// ---------- the seven sounds ----------
// Frequencies of looping drones are snapped to multiples of 1/duration, so every
// sine completes whole cycles and the loop point is exact.

const snap = (f, dur) => Math.round(f * dur) / dur;

function drone(dur, rate, seed, o) {
  const xf = 1, n = Math.round(dur * rate), total = n + Math.round(xf * rate);
  const rand = rng(seed);
  const t = (i) => i / rate;
  const parts = o.tones.map(([f, a]) => mul(osc(total, rate, snap(f, dur)), a));
  const beat = fn(total, rate, (s) => 0.75 + 0.25 * Math.sin(TAU * snap(o.beat, dur) * s));
  const trem = o.trem ? fn(total, rate, (s) => 1 - o.trem * (0.5 + 0.5 * Math.sin(TAU * snap(o.tremHz, dur) * s))) : 1;
  let tone = mul(mul(add(...parts), beat), trem);
  const air = mul(biquad(onePoleLP(noise(total, rand), o.airHz, rate), "hp", 90, 0.7, rate), o.air);
  let mix = add(tone, air);
  if (o.swell) {
    const sw = fn(total, rate, (s) => Math.exp(-(((s - o.swell.at) / o.swell.width) ** 2)));
    const body = add(mul(osc(total, rate, snap(o.swell.f, dur)), 0.8), mul(onePoleLP(noise(total, rand), 160, rate), 3));
    mix = add(mix, mul(mul(body, sw), o.swell.amp));
  }
  void t;
  return loopify(mix, n);
}

export const SOUNDS = {
  ambient_low: {
    kind: "music", rate: 11025, dur: 16, peakDb: -22,
    build() {
      return drone(16, 11025, 11, {
        tones: [[55, 0.5], [55.1875, 0.5], [82.5, 0.3], [82.3125, 0.3], [110, 0.06]],
        beat: 0.125, airHz: 500, air: 0.06,
      });
    },
  },
  ambient_dread: {
    kind: "music", rate: 11025, dur: 20, peakDb: -18,
    build() {
      return drone(20, 11025, 23, {
        // 58.25 vs 55 is about a minor second; 174.5 vs 164.5 cluster above.
        tones: [[55, 0.5], [58.25, 0.5], [110, 0.12], [116.5, 0.12], [164.5, 0.04], [174.5, 0.04]],
        beat: 0.15, trem: 0.45, tremHz: 0.3, airHz: 380, air: 0.05,
        swell: { at: 11, width: 2.2, f: 41, amp: 1.1 },
      });
    },
  },
  wind: {
    kind: "sfx", rate: 16000, dur: 5, peakDb: -12,
    build() {
      const dur = 5, rate = 16000, n = dur * rate, total = n + rate / 2, rand = rng(31);
      const w = noise(total, rand);
      const a = biquad(w, "bp", (t) => 520 + 160 * Math.sin(TAU * snap(0.4, dur) * t), 0.9, rate);
      const b = biquad(w, "bp", 1250, 2.5, rate);
      const gust = fn(total, rate, (t) => 0.5 + 0.3 * Math.sin(TAU * t / dur + 1) + 0.2 * Math.sin(TAU * 2 * t / dur));
      return loopify(mul(add(a, mul(b, 0.4)), gust), n);
    },
  },
  creak: {
    kind: "sfx", rate: 16000, dur: 1.6, peakDb: -9,
    build() {
      const rate = 16000, n = Math.round(1.6 * rate), rand = rng(47);
      let ph = 0;
      const saw = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        const f = 150 * Math.exp(-0.9 * t) * (1 + 0.04 * Math.sin(TAU * 11 * t)); // slow downward bend with a wobble
        ph += f / rate;
        saw[i] = 2 * (ph - Math.floor(ph + 0.5));
      }
      // stick-slip: sample-and-hold noise at ~28 Hz, squashed into an irregular gate
      const hold = new Float64Array(n);
      let h = 0.5;
      const step = Math.round(rate / 28);
      for (let i = 0; i < n; i++) { if (i % step === 0) h = rand(); hold[i] = h; }
      const gate = onePoleLP(hold.map((v) => (v > 0.3 ? 0.4 + v * 0.6 : 0.08)), 90, rate);
      const form = add(mul(biquad(saw, "bp", 700, 6, rate), 1), mul(biquad(saw, "bp", 1450, 8, rate), 0.7), mul(biquad(saw, "bp", 2300, 8, rate), 0.3));
      const env = adsr(n, rate, 0.12, 0.3, 0.7, 0.5);
      return mul(mul(form, gate), env);
    },
  },
  whisper: {
    kind: "sfx", rate: 16000, dur: 2.2, peakDb: -10,
    build() {
      const rate = 16000, n = Math.round(2.2 * rate), rand = rng(59);
      const w = biquad(noise(n, rand), "bp", (t) => 2200 + 1800 * Math.sin(TAU * 0.45 * t + 0.5) + 400 * t, 1.4, rate);
      const bursts = [[0.1, 0.22], [0.38, 0.18], [0.62, 0.3], [1.0, 0.2], [1.28, 0.34], [1.72, 0.25]];
      const syl = fn(n, rate, (t) => {
        let v = 0.04;
        for (const [s, d] of bursts) if (t >= s && t < s + d) v = Math.max(v, Math.sin((Math.PI * (t - s)) / d) ** 2 * (0.6 + 0.4 * ((s * 7) % 1)));
        return v;
      });
      return mul(biquad(mul(w, syl), "hp", 900, 0.7, rate), 1);
    },
  },
  kettle: {
    kind: "sfx", rate: 16000, dur: 3.5, peakDb: -9,
    build() {
      const rate = 16000, n = Math.round(3.5 * rate), rand = rng(71);
      const f = (t) => 1800 + 600 * (1 - Math.exp(-t / 1.1));
      const s1 = osc(n, rate, f), s2 = osc(n, rate, (t) => f(t) * 1.013 + 6 * Math.sin(TAU * 5 * t));
      const rise = fn(n, rate, (t) => Math.min(1, t / 0.9) ** 2);
      const whistle = mul(add(s1, s2), mul(rise, 0.5));
      const breath = mul(biquad(noise(n, rand), "bp", 2300, 1.2, rate), fn(n, rate, (t) => 0.15 + 0.6 * rise[Math.round(t * rate)] ));
      const click = fn(n, rate, (t, i) => (t < 0.004 ? (rand() * 2 - 1) * Math.exp(-t / 0.0012) * 2 : 0));
      return fade(add(whistle, breath, click), rate, 0, 0.35);
    },
  },
  music_box: {
    kind: "music", rate: 16000, dur: 7, peakDb: -18,
    build() {
      const rate = 16000, n = Math.round(7 * rate), rand = rng(83);
      // A minor; the last note (Ab) is a semitone flat of the tonic.
      const midi = [76, 72, 69, 71, 72, 76, 74, 72, 69, 68];
      const dry = new Float64Array(n);
      midi.forEach((m, k) => {
        const f = 440 * 2 ** ((m - 69 + (rand() - 0.5) * 0.3) / 12); // up to +-15 cents of detune
        const start = Math.round((0.3 + k * 0.58 + (k === 9 ? 0.35 : 0)) * rate);
        const len = Math.min(n - start, Math.round(2.6 * rate));
        const vel = k === 9 ? 1 : 0.7 + 0.3 * rand();
        for (let i = 0; i < len; i++) {
          const t = i / rate;
          const v = Math.sin(TAU * f * t) * Math.exp(-t / 0.7) + 0.22 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t / 0.25) + 0.08 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t / 0.12);
          dry[start + i] += v * vel * Math.min(1, t / 0.002);
        }
      });
      return fade(reverb(dry, rate, 0.28, 0.8), rate, 0, 0.5);
    },
  },
};

/** Render a sound to a Float64Array with DC removed, ends faded (one-shots) and peak set. */
export function render(key) {
  const s = SOUNDS[key];
  if (!s) throw new Error(`unknown sound: ${key}`);
  const x = removeDC(s.build());
  const loops = key === "ambient_low" || key === "ambient_dread" || key === "wind";
  if (!loops) fade(x, s.rate, 0.005, 0.005);
  return normalize(x, s.peakDb);
}

export const wavBytes = (key) => 44 + 2 * Math.round(SOUNDS[key].dur * SOUNDS[key].rate);

// ---------- analysis ----------

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-TAU) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
        const vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
      }
    }
  }
}

export function analyze(x, rate) {
  const peak = peakOf(x);
  let sq = 0, zc = 0;
  for (let i = 0; i < x.length; i++) { sq += x[i] * x[i]; if (i && (x[i] >= 0) !== (x[i - 1] >= 0)) zc++; }
  const N = 2048, wins = 8;
  const mag = new Float64Array(N / 2);
  for (let w = 0; w < wins; w++) {
    const off = Math.floor(((x.length - N) * w) / Math.max(1, wins - 1));
    if (off < 0) continue;
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[off + i] * (0.5 - 0.5 * Math.cos((TAU * i) / (N - 1)));
    fft(re, im);
    for (let k = 0; k < N / 2; k++) mag[k] += Math.hypot(re[k], im[k]);
  }
  let num = 0, den = 0, best = 1;
  for (let k = 1; k < N / 2; k++) { num += k * mag[k]; den += mag[k]; if (mag[k] > mag[best]) best = k; }
  const bin = rate / N;
  return {
    seconds: +(x.length / rate).toFixed(2),
    peakDb: +(20 * Math.log10(peak || 1e-9)).toFixed(1),
    rmsDb: +(20 * Math.log10(Math.sqrt(sq / x.length) || 1e-9)).toFixed(1),
    centroidHz: Math.round((num / (den || 1)) * bin),
    dominantHz: Math.round(best * bin),
    zcrPerSec: Math.round((zc / x.length) * rate),
  };
}

// ---------- CLI ----------

export function parseArgs(argv) {
  const o = { only: null, out: null, dryRun: false, report: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") o.dryRun = true;
    else if (a === "--report") o.report = true;
    else if (a === "--only") o.only = String(argv[++i] ?? "").split(",").filter(Boolean);
    else if (a === "--out") o.out = argv[++i];
    else throw new Error(`unknown argument: ${a}`);
  }
  return o;
}

export function main(argv, log = console.log) {
  const opts = parseArgs(argv);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const out = resolve(opts.out ?? join(root, "apps/the-hollow/public/assets/audio"));
  const keys = opts.only ?? Object.keys(SOUNDS);
  for (const k of keys) if (!SOUNDS[k]) throw new Error(`unknown sound: ${k} (have ${Object.keys(SOUNDS).join(", ")})`);
  let total = 0;
  for (const k of keys) {
    const s = SOUNDS[k];
    const file = join(out, `${k}.wav`);
    if (opts.dryRun) {
      const b = wavBytes(k);
      total += b;
      log(`plan  ${k.padEnd(14)} ${s.kind.padEnd(5)} ${String(s.rate).padStart(5)} Hz ${String(s.dur).padStart(4)} s ${String(b).padStart(8)} B -> ${file}`);
      continue;
    }
    const x = render(k);
    const buf = encodeWav(x, s.rate);
    mkdirSync(out, { recursive: true });
    writeFileSync(file, buf);
    total += buf.length;
    log(`wrote ${k.padEnd(14)} ${String(buf.length).padStart(8)} B ${file}`);
    if (opts.report) log(`      ${JSON.stringify(analyze(decodeWav(buf).samples, s.rate))}`);
  }
  log(`${opts.dryRun ? "planned" : "total"} ${total} bytes in ${keys.length} files${opts.dryRun ? " (nothing written)" : ""}`);
  return total;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
