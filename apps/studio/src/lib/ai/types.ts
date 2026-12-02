/**
 * Bring-your-own-key AI: shared message and result types. These cross the
 * page <-> worker boundary, so they hold only plain JSON. No type here ever
 * carries an API key back to the page.
 */

import type { AudioKind } from "./models.ts";

export type Provider = "gemini" | "fal";
export type ImageKind = "backdrop" | "sprite";

export const STYLES = {
  painterly_horror: { label: "Painterly horror", prompt: "dark painterly horror illustration, muted colours, soft brush texture, eerie light" },
  flat_silhouette: { label: "Flat silhouette", prompt: "flat silhouette art, two or three flat colours, strong shapes, no texture" },
  pixel_art: { label: "Pixel art", prompt: "16-bit pixel art, limited palette, crisp pixels, no anti-aliasing" },
  watercolour: { label: "Watercolour", prompt: "loose watercolour painting, paper texture, soft edges, gentle washes" },
  anime: { label: "Anime", prompt: "anime visual novel art, clean line art, cel shading" },
  dark_fantasy: { label: "Dark fantasy", prompt: "dark fantasy concept art, dramatic lighting, rich detail" },
} as const;
export type Style = keyof typeof STYLES;

export interface ImageRequest {
  provider: Provider;
  kind: ImageKind;
  prompt: string;
  style: Style;
  /** fal only: remove the background of a sprite with a second call. */
  removeBackground?: boolean;
}

export interface ImageResult {
  /** The image as a data URL straight from the provider (checked again on the page). */
  dataUrl: string;
  provider: Provider | "fake";
  model: string;
  /** True when the background is transparent (asked for and delivered). */
  transparent: boolean;
  /** Plain words for the user, for example why a sprite has no transparency. */
  note?: string;
}

export interface AudioRequest {
  /** A model id from FAL_AUDIO. The user picks it; nothing chooses one for them. */
  model: string;
  kind: AudioKind;
  prompt: string;
  /** Length asked for, in seconds. Drives the cost on some models. */
  seconds: number;
}

export interface AudioResult {
  /** The clip as a data URL (checked again on the page). */
  dataUrl: string;
  provider: "fal" | "fake";
  model: string;
  note?: string;
}

export interface TextRequest {
  /** Instructions plus the user's idea. */
  prompt: string;
  /** JSON schema for structured output. */
  schema: unknown;
  /** 1-based attempt number; only the fake provider reads it. */
  attempt: number;
  /** Which canned answer the fake provider gives. */
  purpose: "draft" | "improve";
}

export interface TextResult {
  /** The parsed JSON the model returned. */
  json: unknown;
  provider: "gemini" | "fake";
  model: string;
}

/** Page -> worker. */
export type ToWorker =
  | { id: number; op: "init"; fake: boolean }
  | { id: number; op: "setKey"; provider: Provider; key: string }
  | { id: number; op: "forget"; provider?: Provider }
  | { id: number; op: "status" }
  /** Lower the session caps; the worker never raises them past its defaults. */
  | { id: number; op: "setCaps"; caps: { image?: number; story?: number; audio?: number } }
  | { id: number; op: "image"; req: ImageRequest }
  | { id: number; op: "text"; req: TextRequest }
  | { id: number; op: "audio"; req: AudioRequest }
  | { id: number; op: "cancel"; target: number };

/** What the page may know about keys: whether one is set, never the key. */
export interface KeyStatus {
  gemini: boolean;
  fal: boolean;
  fake: boolean;
}

/** Worker -> page. `error` is already redacted. */
export type FromWorker =
  | { id: number; ok: true; value: unknown; counted?: boolean }
  | { id: number; ok: false; error: string; cancelled?: boolean; counted?: boolean };
