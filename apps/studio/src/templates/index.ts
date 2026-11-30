import adventure from "./adventure.ts";
import blank from "./blank.ts";
import dungeon from "./dungeon.ts";
import hollow from "./hollow.ts";
import mystery from "./mystery.ts";
import quiz from "./quiz.ts";
import romance from "./romance.ts";
import scifi from "./scifi.ts";
import type { Template } from "./types.ts";

/** Order here is the order on the home screen. */
export const TEMPLATES: Template[] = [blank, mystery, romance, adventure, scifi, quiz, hollow, dungeon];

/** The genre starters: short stories full of [fill-in] guidance. */
export const STARTER_IDS = ["blank", "mystery", "romance", "adventure", "scifi", "quiz"] as const;

export const findTemplate = (id: string): Template | undefined => TEMPLATES.find((t) => t.id === id);

export type { Template };
