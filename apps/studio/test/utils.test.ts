import { describe, expect, it } from "vitest";
import { fmtBytes, uniqueTitle } from "../src/lib/utils.ts";

describe("fmtBytes", () => {
  it("uses KB under 1 MB and MB above, so the header and the Assets tab agree", () => {
    expect(fmtBytes(12 * 1024)).toBe("12 KB");
    expect(fmtBytes(10)).toBe("1 KB");
    expect(fmtBytes(8 * 1024 * 1024)).toBe("8 MB");
    expect(fmtBytes(1.5 * 1024 * 1024)).toBe("1.5 MB");
  });
});

describe("uniqueTitle", () => {
  it("keeps a free name and numbers a taken one", () => {
    expect(uniqueTitle("The Locked Study", [])).toBe("The Locked Study");
    expect(uniqueTitle("The Locked Study", ["the locked study"])).toBe("The Locked Study 2");
    expect(uniqueTitle("The Locked Study", ["The Locked Study", "The Locked Study 2"])).toBe("The Locked Study 3");
  });
  it("never passes the name limit", () => {
    const long = "x".repeat(40);
    expect(uniqueTitle(long, [long], 40).length).toBeLessThanOrEqual(40);
  });
});

import { quizProblems } from "../src/lib/quiz.ts";
describe("quiz builder blank question", () => {
  it("has no right answer picked until the teacher picks one", () => {
    const spec = { title: "T", lives: 3, passMark: 1, art: false, questions: [{ prompt: "Q?", answers: ["a", "b", "c", "d"] as [string, string, string, string], correct: -1, explain: "e" }] };
    expect(quizProblems(spec as never).some((p) => p.includes("pick which answer is right"))).toBe(true);
  });
});
