import type { Diagnostic } from "@grimoire/engine";

/** The first quoted name in an engine message, without the `{}` of a line-text variable. */
const quoted = (m: string): string => (/"([^"]+)"/.exec(m)?.[1] ?? "").replace(/^\{(.*)\}$/, "$1");

/**
 * A problem in plain words, for people who are not reading the engine's log.
 * The engine keeps its codes and wording; the Studio only changes what it shows.
 * Anything not listed falls back to the engine's own message, without the code.
 */
export function plainProblem(d: Diagnostic): string {
  const m = d.message;
  const name = quoted(m);
  switch (d.code) {
    case "E001":
      return `${m.startsWith("next") ? "The next scene" : "A choice"} goes to “${name}”, but there is no scene with that name. Pick another scene.`;
    case "E002":
      return /has 0 exits/.test(m) ? "This scene has no way out yet. Choose what happens next: a choice, a next scene, or an ending." : "This scene has more than one way out. Keep one: a choice, a next scene, or an ending.";
    case "E003":
      return `Not connected yet: no choice leads to “${d.nodeId ?? name}”. Add a choice that goes here, or delete the scene.`;
    case "E004":
      return /speaker/.test(m) ? `A line names the speaker “${name}”, who is not in the Cast.` : `“${name}” is used but not set up. Add it on the Variables tab.`;
    case "E005": {
      const kind = /scene\.(image|music|sfx)/.exec(m)?.[1];
      return `This scene uses the ${kind === "image" ? "picture" : kind === "music" ? "music" : "sound"} “${name}”, which is not in Assets.`;
    }
    case "E007":
      return `“${name}” is a constant, so a choice cannot change it.`;
    case "E008":
      return "A player who gets here can never reach an ending. Add a way out of the loop.";
    case "E009":
      return "Every choice here has a condition, so a player could get stuck. Leave at least one choice open to everyone.";
    case "E011":
      return "The first scene is missing. Set a start scene.";
    case "W001":
      return `The variable “${name}” is set up but nothing uses it. Use it in a choice or line, or delete it.`;
    case "W002":
      return `“${name}” is in the Cast, but no line uses them.`;
    case "W003":
      return `The asset “${name}” is not used by any scene.`;
    default:
      return m;
  }
}
