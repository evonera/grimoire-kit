/**
 * Pure request builders and response parsers for the real providers. The
 * worker turns a request into `fetch(url, init)`; these functions never see
 * a key except to put it in a header. Keeping them pure makes them testable.
 */
import { FAL, GEMINI, SIZES, audioModel } from "./models.ts";
import { STYLES } from "./types.ts";
import type { AudioRequest, ImageRequest, TextRequest } from "./types.ts";

export interface HttpCall {
  url: string;
  init: { method: "POST"; headers: Record<string, string>; body: string };
}

const SPRITE_HINT = "one full-body character, standing, centred, facing the viewer, plain flat background, nothing else in the frame";
const BACKDROP_HINT = "a wide visual novel background scene, no people, no text, no watermark";

export function imagePrompt(req: ImageRequest): string {
  const style = STYLES[req.style]?.prompt ?? "";
  const kind = req.kind === "sprite" ? SPRITE_HINT : BACKDROP_HINT;
  return `${req.prompt.trim()}. ${kind}. Style: ${style}.`;
}

// ─── Gemini ──────────────────────────────────────────────────────────────────

export function geminiImageCall(req: ImageRequest, key: string): HttpCall {
  const size = SIZES.gemini[req.kind];
  return {
    url: GEMINI.imageUrl(GEMINI.imageModel),
    init: {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: imagePrompt(req) }] }],
        // REST example in https://aistudio.google.com/docs/image-generation.md?generate-content=true
        generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: size.aspectRatio, imageSize: "1K" } },
      }),
    },
  };
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
  inline_data?: { mime_type?: string; data?: string };
}

function geminiParts(json: unknown): GeminiPart[] {
  const c = (json as { candidates?: Array<{ content?: { parts?: GeminiPart[] } }> })?.candidates;
  return c?.[0]?.content?.parts ?? [];
}

/** First inline image as a data URL, or an error in plain words. */
export function parseGeminiImage(json: unknown): { ok: true; dataUrl: string } | { ok: false; message: string } {
  for (const p of geminiParts(json)) {
    const d = p.inlineData ?? (p.inline_data ? { mimeType: p.inline_data.mime_type, data: p.inline_data.data } : undefined);
    if (d?.data && typeof d.data === "string") return { ok: true, dataUrl: `data:${d.mimeType ?? "image/png"};base64,${d.data}` };
  }
  const reason = (json as { promptFeedback?: { blockReason?: string } })?.promptFeedback?.blockReason;
  return { ok: false, message: reason ? `Gemini declined this prompt (${reason}). Try different words.` : "Gemini answered without an image. Try again or change the prompt." };
}

export function geminiTextCall(req: TextRequest, key: string): HttpCall {
  return {
    url: GEMINI.textUrl(GEMINI.textModel),
    init: {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: req.prompt }] }],
        // REST shape from https://aistudio.google.com/docs/structured-output.md?generate-content=true:
        // "set response_json_schema (or responseFormat.text.schema in REST)".
        generationConfig: { responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: req.schema } } },
      }),
    },
  };
}

export function parseGeminiText(json: unknown): { ok: true; json: unknown } | { ok: false; message: string } {
  const text = geminiParts(json)
    .map((p) => p.text ?? "")
    .join("");
  if (!text) return { ok: false, message: "Gemini answered with no text. Try again." };
  try {
    return { ok: true, json: JSON.parse(text) };
  } catch {
    return { ok: false, message: "Gemini's answer was not valid JSON. Try again." };
  }
}

// ─── fal ─────────────────────────────────────────────────────────────────────

export function falImageCall(req: ImageRequest, key: string): HttpCall {
  const s = SIZES.fal[req.kind];
  return {
    url: FAL.url(FAL.imageModel),
    init: {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Key ${key}` },
      body: JSON.stringify({
        prompt: imagePrompt(req),
        image_size: { width: s.width, height: s.height },
        num_images: 1,
        // Inline data URI: the image never needs to be fetched from a CDN host.
        sync_mode: true,
        output_format: req.kind === "sprite" ? "png" : "jpeg",
        enable_safety_checker: true,
      }),
    },
  };
}

export function falBackgroundCall(dataUrl: string, key: string): HttpCall {
  return {
    url: FAL.url(FAL.bgModel),
    init: {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Key ${key}` },
      body: JSON.stringify({ image_url: dataUrl, output_format: "png", sync_mode: true }),
    },
  };
}

/** fal answers `{ images: [{ url }] }` (text-to-image) or `{ image: { url } }` (BiRefNet). The url is a data URI with sync_mode, else an https link. */
export function parseFalImage(json: unknown): { ok: true; url: string } | { ok: false; message: string } {
  const j = json as { images?: Array<{ url?: string }>; image?: { url?: string }; has_nsfw_concepts?: boolean[] };
  if (j?.has_nsfw_concepts?.[0]) return { ok: false, message: "fal's safety checker flagged this image. Try a different prompt." };
  const url = j?.images?.[0]?.url ?? j?.image?.url;
  if (typeof url === "string" && url) return { ok: true, url };
  return { ok: false, message: "fal answered without an image. Try again." };
}

/** Best effort: the provider's own error message, if the body has one. */
export function providerError(status: number, body: unknown): string {
  const b = body as { error?: { message?: string } | string; detail?: unknown; message?: string };
  const raw =
    typeof b?.error === "string" ? b.error : b?.error?.message ?? (typeof b?.detail === "string" ? b.detail : Array.isArray(b?.detail) ? JSON.stringify(b.detail) : b?.message);
  const hint = status === 401 || status === 403 ? "The key was refused. Check it in Settings." : status === 429 ? "Rate limit or quota reached. Wait a moment, or check your plan." : `The provider answered ${status}.`;
  return raw ? `${hint} (${String(raw).slice(0, 200)})` : hint;
}

// ─── fal audio ───────────────────────────────────────────────────────────────

/**
 * Request for one fal text-to-audio model. Field names come from each model's page
 * (see FAL_AUDIO in models.ts). Always asks for MP3, since the Studio takes only MP3 and OGG.
 * Throws for a model that is not in the list.
 */
export function falAudioCall(req: AudioRequest, key: string): HttpCall {
  const m = audioModel(req.model);
  if (!m) throw new Error("That sound model is not in the list.");
  const s = Math.round(req.seconds * 10) / 10;
  const prompt = req.prompt.trim();
  let body: Record<string, unknown>;
  if (m.id === "fal-ai/elevenlabs/sound-effects/v2") body = { text: prompt, duration_seconds: s, output_format: "mp3_44100_128" };
  else if (m.id === "fal-ai/stable-audio-3/medium/text-to-audio") body = { prompt, duration: s, output_format: "mp3", bitrate: "128k" };
  else body = { prompt, music_length_ms: Math.round(s * 1000), force_instrumental: true, output_format: "mp3_44100_128" };
  return { url: FAL.url(m.id), init: { method: "POST", headers: { "content-type": "application/json", authorization: `Key ${key}` }, body: JSON.stringify(body) } };
}

/** The `audio` field is a File `{ url }`, or a bare string, or (some models) a list of files. */
export function parseFalAudio(json: unknown): { ok: true; url: string } | { ok: false; message: string } {
  const a = (json as { audio?: unknown })?.audio;
  const f = Array.isArray(a) ? a[0] : a;
  const url = typeof f === "string" ? f : (f as { url?: unknown } | undefined)?.url;
  if (typeof url === "string" && url) return { ok: true, url };
  return { ok: false, message: "fal answered without an audio file. Try again." };
}
