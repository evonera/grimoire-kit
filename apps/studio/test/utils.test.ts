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
