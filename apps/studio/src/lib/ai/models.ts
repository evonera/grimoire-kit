/**
 * Models, endpoints and prices. Read from the providers' docs on 2026-11-30:
 * - Gemini image generation: https://aistudio.google.com/docs/image-generation
 *   (generateContent variant: https://aistudio.google.com/docs/image-generation.md?generate-content=true)
 * - Gemini structured output: https://aistudio.google.com/docs/structured-output.md?generate-content=true
 * - Gemini pricing: https://aistudio.google.com/docs/pricing
 * - fal FLUX schnell: https://fal.ai/models/fal-ai/flux/schnell/llms.txt
 * - fal BiRefNet v2 (background removal): https://fal.ai/models/fal-ai/birefnet/v2/llms.txt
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
