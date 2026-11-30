import { describe, it, expect } from "vitest";
import { hudModel } from "../src/hud.ts";

describe("hudModel", () => {
  it("reads sanity and builds the label", () => {
    expect(hudModel({ sanity: 7 })).toMatchObject({ sanity: 7, glow: 0.7, label: "Sanity 7 of 10", cracked: false, low: false });
  });
  it("cracks under 4 and turns low at 3 or less", () => {
    expect(hudModel({ sanity: 4 })).toMatchObject({ cracked: false, low: false });
    expect(hudModel({ sanity: 3 })).toMatchObject({ cracked: true, low: true });
  });
  it("treats missing vars as 0 and clamps", () => {
    expect(hudModel(undefined)).toMatchObject({ sanity: 0, hasKey: false, hasLocket: false });
    expect(hudModel({ sanity: 99 }).sanity).toBe(10);
    expect(hudModel({ sanity: -2 }).sanity).toBe(0);
    expect(hudModel({ sanity: Number.NaN }).sanity).toBe(0);
    expect(hudModel({ sanity: 2.9 }).sanity).toBe(2);
  });
  it("shows items only when exactly true", () => {
    expect(hudModel({ has_key: true, has_locket: "yes" })).toMatchObject({ hasKey: true, hasLocket: false });
  });
});
