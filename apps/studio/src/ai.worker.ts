/// <reference lib="webworker" />
/**
 * Dedicated worker that holds the user's AI keys and makes every provider
 * request. Loaded as its own file (Vite `?worker`), so the page CSP keeps
 * `worker-src 'self'`. A file worker does not inherit the page's meta CSP, so
 * the worker's own fence (`checkRequestUrl`: https, provider hosts, no key in
 * a URL) is what limits its requests. It also enforces the session caps.
 * The page can ask it to spend, but cannot read a key back.
 */
import { AiCore } from "./lib/ai/core.ts";
import type { ImageKind, ToWorker } from "./lib/ai/types.ts";

declare const self: DedicatedWorkerGlobalScope;

/** A placeholder image for the fake provider, drawn with OffscreenCanvas. */
async function fakeImage(kind: ImageKind, prompt: string): Promise<string> {
  const [w, h] = kind === "backdrop" ? [1376, 768] : [848, 1264];
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d");
  if (!g) throw new Error("No canvas in this browser.");
  let seed = [...prompt].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  if (kind === "backdrop") {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, `hsl(${Math.floor(rnd() * 360)} 45% 18%)`);
    sky.addColorStop(1, `hsl(${Math.floor(rnd() * 360)} 35% 8%)`);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < 80; i++) g.fillRect(rnd() * w, rnd() * h * 0.6, 2, 2);
    g.fillStyle = "#05060c";
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 64) g.lineTo(x, h * 0.65 + rnd() * h * 0.2);
    g.lineTo(w, h);
    g.fill();
  } else {
    // Transparent canvas: a simple figure silhouette.
    g.fillStyle = `hsl(${Math.floor(rnd() * 360)} 40% 55%)`;
    g.beginPath();
    g.arc(w / 2, h * 0.2, w * 0.12, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(w * 0.3, h * 0.95);
    g.lineTo(w * 0.36, h * 0.33);
    g.lineTo(w * 0.64, h * 0.33);
    g.lineTo(w * 0.7, h * 0.95);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.font = "600 28px system-ui, sans-serif";
  g.fillText("AI placeholder (fake provider)", 32, 56);
  const blob = await c.convertToBlob({ type: kind === "backdrop" ? "image/jpeg" : "image/png", quality: 0.85 });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${blob.type};base64,${btoa(s)}`;
}

const core = new AiCore({ fetch: (...a) => fetch(...a), fakeImage });

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (!msg || typeof msg !== "object" || typeof msg.id !== "number") return;
  self.postMessage(await core.handle(msg));
};
