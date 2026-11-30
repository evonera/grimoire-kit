import { describe, it, expect } from "vitest";
import { hudModel } from "../src/hud.ts";

describe("hudModel", () => {
  it("reads normal values and builds the label", () => {
    expect(hudModel({ torch: 3, score: 7, keys: 1 })).toMatchObject({ torch: 3, score: 7, keys: 1, label: "Torch 3 of 5" });
  });
  it("treats missing vars and a missing object as 0", () => {
    expect(hudModel({})).toMatchObject({ torch: 0, score: 0, keys: 0, label: "Torch 0 of 5" });
    expect(hudModel(undefined).torch).toBe(0);
  });
  it("clamps out-of-range values and ignores non-numbers", () => {
    expect(hudModel({ torch: 99, score: -4, keys: Number.NaN }).torch).toBe(5);
    expect(hudModel({ torch: -2, score: -4, keys: "x" })).toMatchObject({ torch: 0, score: 0, keys: 0 });
    expect(hudModel({ torch: 2.9 }).torch).toBe(2);
  });
});
