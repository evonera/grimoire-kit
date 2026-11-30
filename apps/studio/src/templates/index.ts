import blank from "./blank.ts";
import dungeon from "./dungeon.ts";
import hollow from "./hollow.ts";
import type { Template } from "./types.ts";

/** Order here is the order on the home screen. */
export const TEMPLATES: Template[] = [blank, hollow, dungeon];

export const findTemplate = (id: string): Template | undefined => TEMPLATES.find((t) => t.id === id);

export type { Template };
