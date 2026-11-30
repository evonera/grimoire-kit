import type { Story } from "@grimoire/engine";

/**
 * One template = one module in this folder. To add a template: create a file
 * that default-exports a Template, then add it to ./index.ts. The editor does
 * not change.
 */
export interface Template {
  id: string;
  title: string;
  /** Shown as a small label on the card. */
  genre: string;
  /** One-line pitch. */
  description: string;
  /** Scene count shown on the card (a test checks it matches the story). */
  scenes: number;
  /** Cover image URL, relative to the Studio's public folder. */
  cover: string;
  /** Returns a fresh story every call. Large ones import their JSON on demand. */
  load: () => Promise<Story>;
}
