#!/usr/bin/env node
/**
 * gen-assets: build-time CLI that makes ONE image or sound with your own fal key
 * and puts it in an app's public/assets folder, with a credit entry.
 *
 *   FAL_KEY=... node tools/gen-assets.mjs --model <fal model id> --app <app folder> --name <asset name> --prompt "<text>" [options]
 *
 *   --model     REQUIRED. No default: you pick (and pay for) the model. Sound models and prices:
 *               the list in apps/studio/src/lib/ai/models.ts (FAL_AUDIO). Image model: fal-ai/flux/schnell.
 *   --app       folder name under apps/, for example the-hollow
 *   --name      file name without extension: a-z, 0-9, _ and -, up to 40 characters
 *   --prompt    what to make (up to 600 characters)
 *   --seconds   sound only: clip length (limits per model are printed on error)
 *   --kind      image only: backdrop or sprite
 *   --style     image only, REQUIRED for images: one of the style names in apps/studio/src/lib/ai/types.ts
 *   --dry-run   print the request (key hidden) and the estimated cost; send nothing; needs no key
 *   --force     replace an existing file
 *
 * The key is read only from the FAL_KEY environment variable and is never printed or written.
 * Output: <app>/public/assets/audio/<name>.mp3|ogg or img/<name>.png|jpg|webp, plus an entry in
 * <app>/public/assets/ai-credits.json (model, prompt, date, price note, licence note, docs link).
 * It does not edit story.json: it prints the line to add. Same limits as the Studio: MP3 or OGG
 * up to 3 MB for sound (WAV is refused), PNG/JPEG/WebP for images, fal hosts only.
 *
 * Reuses the Studio's own request builders, prices and host list (node strips the types).
 * Not tested against fal: no key was used to build it; tests use a fake fetch.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FAL, FAL_AUDIO, audioModel, isAllowedHost } from "../apps/studio/src/lib/ai/models.ts";
import { audioCost, estimate, imageCost } from "../apps/studio/src/lib/ai/cost.ts";
import { falAudioCall, falImageCall, parseFalAudio, parseFalImage, providerError } from "../apps/studio/src/lib/ai/providers.ts";
import { redact } from "../apps/studio/src/lib/ai/redact.ts";
import { STYLES } from "../apps/studio/src/lib/ai/types.ts";
import { LIMITS } from "../apps/studio/src/lib/limits.ts";

const here = dirname(fileURLToPath(import.meta.url));
const FLAGS = new Set(["dry-run", "force"]);
const VALUED = new Set(["model", "app", "name", "prompt", "seconds", "kind", "style"]);

/** Tiny argv parser: `--flag` or `--key value`. Unknown options are an error. */
export function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) throw new Error(`Unexpected argument "${a}".`);
    const k = a.slice(2);
    if (FLAGS.has(k)) o[k] = true;
    else if (VALUED.has(k)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new Error(`--${k} needs a value.`);
      o[k] = v;
    } else throw new Error(`Unknown option --${k}.`);
  }
  return o;
}

const magic = (b) => {
  const t = String.fromCharCode(...b.subarray(0, 12));
  if (t.startsWith("RIFF") && t.slice(8, 12) === "WAVE") return "wav";
  if (t.startsWith("OggS")) return "ogg";
  if (t.startsWith("ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "mp3";
  if (b[0] === 0x89 && t.slice(1, 4) === "PNG") return "png";
  if (b[0] === 0xff && b[1] === 0xd8) return "jpg";
  if (t.startsWith("RIFF") && t.slice(8, 12) === "WEBP") return "webp";
  return "unknown";
};

/** Fetch a fal result URL (data: or an allowed https host) as bytes, never over `max`. */
async function download(url, max, fetchFn) {
  if (url.startsWith("data:")) {
    const m = /^data:[^;,]+;base64,(.*)$/s.exec(url);
    if (!m) throw new Error("fal returned a data URL that is not base64.");
    if ((m[1].length * 3) / 4 > max) throw new Error(`The result is over ${max} bytes, the limit.`);
    return Uint8Array.from(Buffer.from(m[1], "base64"));
  }
  const u = new URL(url);
  if (u.protocol !== "https:" || !isAllowedHost(u.hostname)) throw new Error(`fal returned the file from ${u.hostname}, a host this tool does not allow. Nothing was written.`);
  const res = await fetchFn(url, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error(`Could not download the result (${res.status}).`);
  if (Number(res.headers?.get?.("content-length") ?? 0) > max) throw new Error(`The result is over ${max} bytes, the limit.`);
  const bytes = new Uint8Array(await (await res.blob()).arrayBuffer());
  if (bytes.length > max) throw new Error(`The result is ${bytes.length} bytes. The limit is ${max}.`);
  return bytes;
}

/**
 * Run the CLI. `deps` makes it testable: { env, fetch, root (repo root), out, err, now }.
 * Returns the exit code and never throws.
 */
export async function run(argv, deps = {}) {
  const env = deps.env ?? process.env;
  const fetchFn = deps.fetch ?? fetch;
  const root = deps.root ?? resolve(here, "..");
  const out = deps.out ?? ((s) => console.log(s));
  const err = deps.err ?? ((s) => console.error(s));
  const now = deps.now ?? (() => new Date());
  const key = String(env.FAL_KEY ?? "").trim();
  try {
    const a = parseArgs(argv);
    if (!a.model) {
      const ids = [...FAL_AUDIO.map((m) => `${m.id}  (${m.kind}, ${m.price})`), `${FAL.imageModel}  (image)`];
      throw new Error(`--model is required. There is no default: pick one.\n  ${ids.join("\n  ")}`);
    }
    const sound = audioModel(a.model);
    const image = a.model === FAL.imageModel;
    if (!sound && !image) throw new Error(`"${a.model}" is not a model this tool knows. Run it without --model to see the list.`);
    if (!/^[a-z0-9-]{1,40}$/.test(a.app ?? "")) throw new Error("--app must be an app folder name under apps/, for example the-hollow.");
    if (!/^[a-z0-9_-]{1,40}$/.test(a.name ?? "")) throw new Error("--name must be 1-40 characters of a-z, 0-9, _ or -.");
    const prompt = String(a.prompt ?? "").trim();
    if (prompt.length < 3 || prompt.length > 600) throw new Error("--prompt must be 3 to 600 characters.");
    const appDir = join(root, "apps", a.app);
    if (!existsSync(appDir)) throw new Error(`apps/${a.app} does not exist.`);

    let call, cost, seconds, kind, priceNote, licence, docs;
    if (sound) {
      seconds = Number(a.seconds);
      if (!Number.isFinite(seconds) || seconds < sound.minSeconds || seconds > sound.maxSeconds) throw new Error(`--seconds must be ${sound.minSeconds} to ${sound.maxSeconds} for ${sound.label}.`);
      if (a.kind || a.style) throw new Error("--kind and --style are for images only.");
      kind = sound.kind;
      call = falAudioCall({ model: sound.id, kind, prompt, seconds }, key || "<FAL_KEY>");
      cost = audioCost(sound.id, seconds);
      priceNote = sound.price;
      licence = sound.licence;
      docs = sound.docs;
    } else {
      if (a.seconds) throw new Error("--seconds is for sound only.");
      if (a.kind !== "backdrop" && a.kind !== "sprite") throw new Error("--kind must be backdrop or sprite for an image.");
      if (!STYLES[a.style]) throw new Error(`--style is required for an image: ${Object.keys(STYLES).join(", ")}.`);
      kind = a.kind;
      call = falImageCall({ provider: "fal", kind, prompt, style: a.style }, key || "<FAL_KEY>");
      cost = imageCost("fal", kind, false);
      priceNote = `$${FAL.pricePerMegapixel} per megapixel`;
      licence = "Check fal's page for the model's licence before you ship.";
      docs = `https://fal.ai/models/${FAL.imageModel}/llms.txt`;
    }

    if (a["dry-run"]) {
      const shown = { ...call.init, headers: { ...call.init.headers, authorization: "Key <FAL_KEY hidden>" }, body: JSON.parse(call.init.body) };
      out(`DRY RUN: nothing is sent.\nPOST ${call.url}\n${JSON.stringify(shown, null, 2)}\nEstimated cost: ${estimate(cost)} (${priceNote}). fal bills the real amount.`);
      return 0;
    }
    if (!key) throw new Error("Set the FAL_KEY environment variable first. The key is never read from an argument and never printed.");

    const res = await fetchFn(call.url, { ...call.init, credentials: "omit", referrerPolicy: "no-referrer" });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) throw new Error(providerError(res.status, body));
    const parsed = sound ? parseFalAudio(body) : parseFalImage(body);
    if (!parsed.ok) throw new Error(parsed.message);
    const max = sound ? LIMITS.audio.bytes : kind === "backdrop" ? LIMITS.background.bytes : LIMITS.sprite.bytes;
    const bytes = await download(parsed.url, max, fetchFn);
    const type = magic(bytes);
    if (type === "wav") throw new Error("The model returned a WAV file. Only MP3 or OGG is kept, so nothing was written.");
    if (bytes.length === 0 || (sound ? !["mp3", "ogg"].includes(type) : !["png", "jpg", "webp"].includes(type))) throw new Error(`The result is not a ${sound ? "MP3 or OGG" : "PNG, JPEG or WebP"} file. Nothing was written.`);

    const dir = join(appDir, "public", "assets", sound ? "audio" : "img");
    const rel = `assets/${sound ? "audio" : "img"}/${a.name}.${type}`;
    const file = join(appDir, "public", rel);
    if (existsSync(file) && !a.force) throw new Error(`${rel} already exists. Use --force to replace it.`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, bytes);
    const creditsPath = join(appDir, "public", "assets", "ai-credits.json");
    let credits = [];
    if (existsSync(creditsPath)) {
      credits = JSON.parse(readFileSync(creditsPath, "utf8"));
      if (!Array.isArray(credits)) throw new Error("ai-credits.json is not a list. Fix it by hand first.");
    }
    credits = credits.filter((c) => c.file !== rel);
    credits.push({ file: rel, kind, model: a.model, prompt, ...(sound ? { seconds } : {}), createdAt: now().toISOString(), estimatedCostUsd: Number(cost.toFixed(4)), price: priceNote, licence, docs });
    writeFileSync(creditsPath, JSON.stringify(credits, null, 2) + "\n");
    out(`Wrote apps/${a.app}/public/${rel} (${bytes.length} bytes) and updated ai-credits.json.\nAdd it to story.json under assets.${sound ? (kind === "music" ? "music" : "sfx") : "images"}: "${a.name}": "${rel}"`);
    return 0;
  } catch (e) {
    err(`gen-assets: ${redact(e instanceof Error ? e.message : String(e), key ? [key] : [])}`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await run(process.argv.slice(2));
}
