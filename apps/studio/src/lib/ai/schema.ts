/**
 * The JSON schema sent to Gemini for structured output: a subset of
 * packages/engine/schema/story.schema.json that Gemini's schema engine
 * accepts (it has no `propertyNames`, `oneOf`, `$ref` to defs or `const`).
 * Maps stay maps (`additionalProperties`), so the answer is a Story as is.
 * Conditions are simple comparisons only; the test checks every property
 * name here exists in the engine schema, so it cannot drift into fields
 * the engine does not know.
 */

const scalar = { type: ["string", "number", "boolean"] };
const effect = {
  type: "object",
  properties: { op: { type: "string", enum: ["set", "add"] }, var: { type: "string" }, value: scalar },
  required: ["op", "var", "value"],
};

const node = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: { speaker: { type: "string", description: "A key of speakers, or omit for narration." }, text: { type: "string", description: "At most 600 characters." } },
        required: ["text"],
      },
    },
    scene: {
      type: "object",
      properties: { fx: { type: "array", items: { type: "string", enum: ["glitch", "flicker", "shake"] } } },
    },
    onEnter: { type: "array", items: effect },
    choices: {
      type: "array",
      description: "Use exactly one of choices, next or ending.",
      items: {
        type: "object",
        properties: {
          text: { type: "string", description: "At most 120 characters." },
          go: { type: "string", description: "A key of nodes." },
          if: {
            type: "object",
            properties: { var: { type: "string" }, op: { type: "string", enum: ["==", "!=", ">", ">=", "<", "<="] }, value: scalar },
            required: ["var", "op", "value"],
          },
          effects: { type: "array", items: effect },
        },
        required: ["text", "go"],
      },
    },
    next: { type: "string", description: "A key of nodes." },
    ending: {
      type: "object",
      properties: { title: { type: "string" }, kind: { type: "string", enum: ["good", "bad", "neutral", "secret"] } },
      required: ["title"],
    },
  },
  required: ["lines"],
};

export const NODE_SCHEMA = node;

export const STORY_SCHEMA = {
  type: "object",
  properties: {
    meta: {
      type: "object",
      properties: { title: { type: "string" }, description: { type: "string" }, start: { type: "string", description: "A key of nodes." } },
      required: ["title", "start"],
    },
    variables: {
      type: "object",
      description: "Keys are lowercase ids like has_key.",
      additionalProperties: {
        type: "object",
        properties: { type: { type: "string", enum: ["number", "boolean", "string"] }, initial: scalar, min: { type: "number" }, max: { type: "number" } },
        required: ["type", "initial"],
      },
    },
    speakers: {
      type: "object",
      description: "Keys are lowercase ids like mara.",
      additionalProperties: {
        type: "object",
        properties: { name: { type: "string" }, color: { type: "string", description: "Exactly #rrggbb." } },
        required: ["name"],
      },
    },
    nodes: { type: "object", description: "Keys are lowercase scene ids like cellar_door.", additionalProperties: node },
  },
  required: ["meta", "variables", "nodes"],
};
