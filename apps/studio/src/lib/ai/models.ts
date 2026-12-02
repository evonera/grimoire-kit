/**
 * Models, endpoints and prices. Read from the providers' docs on 2026-11-30:
 * - Gemini image generation: https://aistudio.google.com/docs/image-generation
 *   (generateContent variant: https://aistudio.google.com/docs/image-generation.md?generate-content=true)
 * - Gemini structured output: https://aistudio.google.com/docs/structured-output.md?generate-content=true
 * - Gemini pricing: https://aistudio.google.com/docs/pricing
 * - fal FLUX schnell: https://fal.ai/models/fal-ai/flux/schnell/llms.txt
 * - fal BiRefNet v2 (background removal): https://fal.ai/models/fal-ai/birefnet/v2/llms.txt
 * - fal audio models, read from each model's llms.txt on 2026-12-02 (see FAL_AUDIO below).
 * Prices are estimates for the confirm dialog only; the provider bills the truth.
 */

export const GEMINI = {
  imageModel: "gemini-nano-banana-2.1",
  textModel: "gemini-3.8-flash",
  // generateContent is the API whose CORS preflight accepts our headers
  // (the Interactions API needs an Api-Revision header that browsers may not send).
  imageUrl: (model: string) => `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent`,
  textUrl: (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
  /** USD per 1K-resolution image (paid tier). */
  imagePrice: 0.0336,
  /** USD per 1M tokens (paid tier, through 2026-12-31). */
  textInPrice: 0.75,
  textOutPrice: 3.75,
  pricingPage: "https://aistudio.google.com/docs/pricing",
  keyPage: "https://aistudio.google.com/apikey",
  /** Where to set a project spend cap (Cloud billing budgets). */
  billingPage: "https://console.cloud.google.com/billing",
} as const;

export const FAL = {
  imageModel: "fal-ai/flux/schnell",
  bgModel: "fal-ai/birefnet/v2",
  url: (model: string) => `https://fal.run/${model}`,
  /** USD per megapixel. */
  pricePerMegapixel: 0.003,
  /** The model page lists $0 per compute second; treat as about free, may change. */
  bgPrice: 0,
  pricingPage: "https://fal.ai/pricing",
  keyPage: "https://fal.ai/dashboard/keys",
  billingPage: "https://fal.ai/dashboard/billing",
} as const;

/** Every host the worker may call. The worker checks this before each fetch; the page CSP repeats it. */
export const ALLOWED_HOSTS = ["generativelanguage.googleapis.com", "fal.run", "fal.media"] as const;
/** fal may answer with a link on a fal.media subdomain instead of inline data. */
export const isAllowedHost = (host: string): boolean =>
  ALLOWED_HOSTS.includes(host as (typeof ALLOWED_HOSTS)[number]) || host.endsWith(".fal.media");

/** Pixel sizes we ask for. Both fit the Studio's upload limits (bg 1920x1080, sprite 1024x1536). */
export const SIZES = {
  // Gemini 1K sizes per aspect ratio, from the image-generation docs table.
  gemini: { backdrop: { aspectRatio: "16:9", width: 1376, height: 768 }, sprite: { aspectRatio: "2:3", width: 848, height: 1264 } },
  fal: { backdrop: { width: 1344, height: 768 }, sprite: { width: 832, height: 1248 } },
} as const;

/**
 * fal text-to-audio models the user may pick from. There is no default: the Studio lists
 * price and licence next to each one. Every entry was read from fal's own page on
 * 2026-12-02 (https://fal.ai/models/<id>/llms.txt, same text as .../api). Prices are what
 * those pages said that day; the confirm dialog shows an estimate and fal bills the truth.
 * "Licence" is the `licenseType` field in fal's /api page plus what the page says about
 * training data. fal's page does not print the licence text, so the user must read the
 * model owner's terms before shipping a game.
 *
 * Kept (all three return MP3 and an `audio` file with a URL):
 * - fal-ai/elevenlabs/sound-effects/v2: $0.002 per second. Input `text`, `duration_seconds`
 *   (0.5-22), `output_format` "mp3_44100_128". Output `audio` {url}, "in MP3 format". licenseType commercial.
 * - fal-ai/stable-audio-3/medium/text-to-audio: $0.0376 per audio. Input `prompt`, `duration`
 *   (1-380 s), `output_format` ("mp3" default; also wav, flac, ogg, opus, m4a, aac), `bitrate`.
 *   Output `audio` File. Page: "trained on fully licensed data for safe commercial use". licenseType commercial.
 * - fal-ai/elevenlabs/music: $0.6 per output minute, rounded up to the next minute. Input `prompt`,
 *   `music_length_ms` (3000-600000), `force_instrumental`, `output_format`. Output `audio`, "in MP3 format". licenseType commercial.
 *   Its example output URL is on storage.googleapis.com, which this Studio does not allow. If fal
 *   really answers from there, the worker refuses it in plain words (AiCore.audioData). Not tested against fal.
 *
 * Left out, on purpose:
 * - fal-ai/stable-audio-25/text-to-audio ($0.2 per audio): only a .wav example and no output_format field. The Studio refuses WAV.
 * - cassetteai/sound-effects-generator and cassetteai/music-generator: examples are .wav and there is no format field.
 * - fal-ai/minimax-music: needs a `reference_audio_url` (a reference song) and lyrics, not a text description.
 * - mirelo-ai/sfx2.0/text-to-audio ($0.010 per second until 2026-12-13, then $0.015): it can do MP3 (`upload_audio_format`), but its example
 *   output URL is on cloudfront.net, not an allowed host, and the output is a list. Add it only after the owner decides on the host.
 */
export type AudioKind = "sfx" | "music";

export interface AudioModel {
  id: string;
  kind: AudioKind;
  label: string;
  /** What the price is billed on. "minute" is rounded up to whole minutes. */
  per: "audio" | "second" | "minute";
  usd: number;
  /** Plain words for the picker. */
  price: string;
  licence: string;
  /** Seconds the Studio lets the user ask for. The top is below the model's own limit so the MP3 stays under the 3 MB cap. */
  minSeconds: number;
  maxSeconds: number;
  defaultSeconds: number;
  docs: string;
}

const doc = (id: string) => `https://fal.ai/models/${id}/llms.txt`;

export const FAL_AUDIO: readonly AudioModel[] = [
  {
    id: "fal-ai/elevenlabs/sound-effects/v2",
    kind: "sfx",
    label: "ElevenLabs Sound Effects v2",
    per: "second",
    usd: 0.002,
    price: "$0.002 per second",
    licence: "fal lists it as commercial. Read ElevenLabs' terms before you ship.",
    minSeconds: 1,
    maxSeconds: 22,
    defaultSeconds: 4,
    docs: doc("fal-ai/elevenlabs/sound-effects/v2"),
  },
  {
    id: "fal-ai/stable-audio-3/medium/text-to-audio",
    kind: "music",
    label: "Stable Audio 3 Medium",
    per: "audio",
    usd: 0.0376,
    price: "$0.0376 per clip, whatever its length",
    licence: "fal lists it as commercial and says it was trained on licensed data. Read Stability AI's terms before you ship.",
    minSeconds: 5,
    maxSeconds: 120,
    defaultSeconds: 30,
    docs: doc("fal-ai/stable-audio-3/medium/text-to-audio"),
  },
  {
    id: "fal-ai/elevenlabs/music",
    kind: "music",
    label: "ElevenLabs Music",
    per: "minute",
    usd: 0.6,
    price: "$0.60 per minute, rounded up (a 30 s clip costs $0.60)",
    licence: "fal lists it as commercial. Read ElevenLabs' terms before you ship.",
    minSeconds: 5,
    maxSeconds: 120,
    defaultSeconds: 30,
    docs: doc("fal-ai/elevenlabs/music"),
  },
];

export const audioModel = (id: string): AudioModel | undefined => FAL_AUDIO.find((m) => m.id === id);
