/**
 * Core types for the Grimoire Kit story format.
 * Shape must match schema/story.schema.json.
 */

/** Valid identifier pattern ^[a-z][a-z0-9_]*$ */
export type Id = string;

export type Scalar = number | boolean | string;

// ─── Variable definitions ─────────────────────────────────────────────────────

export interface NumberVariableDef {
  type: "number";
  initial: number;
  min?: number;
  max?: number;
  constant?: boolean;
}
export interface BooleanVariableDef {
  type: "boolean";
  initial: boolean;
  constant?: boolean;
}
export interface StringVariableDef {
  type: "string";
  initial: string;
  constant?: boolean;
}
export type VariableDef = NumberVariableDef | BooleanVariableDef | StringVariableDef;
export type Variables = Record<Id, VariableDef>;

// ─── Conditions ───────────────────────────────────────────────────────────────

export type CompareOp = "==" | "!=" | ">" | ">=" | "<" | "<=";

export interface CompareCondition {
  var: Id;
  op: CompareOp;
  value: Scalar;
}
export interface AllCondition {
  all: Condition[];
}
export interface AnyCondition {
  any: Condition[];
}
export interface NotCondition {
  not: Condition;
}
export type Condition = CompareCondition | AllCondition | AnyCondition | NotCondition;

// ─── Effects ─────────────────────────────────────────────────────────────────

export interface Effect {
  op: "set" | "add";
  var: Id;
  value: Scalar;
}

// ─── Story nodes ─────────────────────────────────────────────────────────────

export interface Line {
  text: string;
  speaker?: Id;
}

export interface Scene {
  image?: Id;
  music?: Id;
  sfx?: Id;
  fx?: string[];
}

export interface Choice {
  text: string;
  go: Id;
  if?: Condition;
  effects?: Effect[];
}

export interface Ending {
  title: string;
  kind?: "good" | "bad" | "neutral" | "secret";
}

export interface Node {
  lines: Line[];
  scene?: Scene;
  onEnter?: Effect[];
  /** Exactly one of choices | next | ending must be present. */
  choices?: Choice[];
  next?: Id;
  ending?: Ending;
}

// ─── Speakers & assets ───────────────────────────────────────────────────────

export interface Speaker {
  name: string;
  color?: string;
  sprite?: string;
}

export interface Assets {
  images?: Record<Id, string>;
  music?: Record<Id, string>;
  sfx?: Record<Id, string>;
}

// ─── Meta ─────────────────────────────────────────────────────────────────────

export interface Meta {
  title: string;
  start: Id;
  author?: string;
  description?: string;
  version?: 1;
  /** An old free-text label (ignored by the player), or a theme object. */
  theme?: string | ThemeObject;
  /** Status bars the player draws when the app has no HUD of its own. At most MAX_HUD_BARS. */
  hud?: HudBar[];
}

/** One bar: `var` must be a declared number variable; it fills value / max. */
export interface HudBar {
  label: string;
  var: Id;
  max: number;
  /** #rrggbb. Default: the theme accent. */
  color?: string;
}

/** Colours are #rrggbb only; font is a key of THEME_FONTS; preset is a key of THEME_PRESETS. */
export interface ThemeObject {
  preset?: string;
  bg?: string;
  text?: string;
  accent?: string;
  font?: string;
}

// ─── Story ───────────────────────────────────────────────────────────────────

export interface Story {
  $schema?: string;
  meta: Meta;
  variables: Variables;
  speakers?: Record<Id, Speaker>;
  assets?: Assets;
  nodes: Record<Id, Node>;
}

// ─── Engine state ────────────────────────────────────────────────────────────

/** All variable runtime values */
export type VarMap = Record<Id, Scalar>;

/** One past moment in a playthrough. Never contains history of its own. */
export interface HistoryEntry {
  nodeId: Id;
  lineIndex: number;
  vars: VarMap;
  /** True once the ending event has been emitted. */
  ended: boolean;
}

/** Serialisable snapshot: the current moment plus at most MAX_HISTORY past ones. */
export interface Snapshot extends HistoryEntry {
  history: HistoryEntry[];
}

// ─── Events emitted by step/choose ───────────────────────────────────────────

export interface LineEvent {
  type: "line";
  text: string;
  speaker?: string; /** resolved display name */
}

export interface SceneEvent {
  type: "scene";
  scene: Scene;
}

export interface ChoicesEvent {
  type: "choices";
  choices: Array<{ text: string; index: number }>;
}

export interface EndingEvent {
  type: "ending";
  ending: Ending;
}

export interface VarsChangedEvent {
  type: "varsChanged";
  vars: VarMap;
}

export interface DiagnosticEvent {
  type: "diagnostic";
  diagnostic: Diagnostic;
}

export type Event =
  | LineEvent
  | SceneEvent
  | ChoicesEvent
  | EndingEvent
  | VarsChangedEvent
  | DiagnosticEvent;

// ─── Diagnostics ─────────────────────────────────────────────────────────────

export type DiagnosticCode =
  | "E001" | "E002" | "E003" | "E004" | "E005"
  | "E006" | "E007" | "E008" | "E009" | "E010"
  | "E011" | "E012" | "E013" | "E000" | "W001" | "W002" | "W003";

export interface Diagnostic {
  code: DiagnosticCode;
  severity: "error" | "warning";
  message: string;
  nodeId?: Id;
}

// ─── Stats ───────────────────────────────────────────────────────────────────

export interface Stats {
  wordCount: number;
  nodeCount: number;
  endingCount: number;
  avgBranchFactor: number;
  estimatedMinutes: number;
}

// ─── Save adapter interface ───────────────────────────────────────────────────

export interface SaveAdapter {
  save(key: string, snapshot: Snapshot): void;
  load(key: string): Snapshot | null;
}

// ─── Engine adapters ─────────────────────────────────────────────────────────

export interface Adapters {
  save?: SaveAdapter;
}
