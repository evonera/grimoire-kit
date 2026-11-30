import blank from "./blank";
import dungeon from "./dungeon";
import hollow from "./hollow";
import type { Template } from "./types";

/** Order here is the order on the home screen. */
export const TEMPLATES: Template[] = [blank, hollow, dungeon];

export const findTemplate = (id: string): Template | undefined => TEMPLATES.find((t) => t.id === id);

export type { Template };
