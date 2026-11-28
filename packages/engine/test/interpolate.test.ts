import { describe, expect, it } from "vitest";
import { interpolate } from "../src/interpolate.ts";

describe("interpolate", () => {
  it("replaces a single var", () =>
    expect(interpolate("Score: {score}", { score: 7 })).toBe("Score: 7"));
  it("replaces multiple vars", () =>
    expect(interpolate("{a} and {b}", { a: "foo", b: "bar" })).toBe("foo and bar"));
  it("leaves unknown vars as-is", () =>
    expect(interpolate("{missing}", {})).toBe("{missing}"));
  it("handles boolean vars", () =>
    expect(interpolate("{flag}", { flag: true })).toBe("true"));
  it("handles string vars", () =>
    expect(interpolate("Hello, {name}!", { name: "Mara" })).toBe("Hello, Mara!"));
  it("no-op on text with no vars", () =>
    expect(interpolate("plain text", {})).toBe("plain text"));
  it("partial replacement", () =>
    expect(interpolate("{known} and {unknown}", { known: 5 })).toBe("5 and {unknown}"));
});
