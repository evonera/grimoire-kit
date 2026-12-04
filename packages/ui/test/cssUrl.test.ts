import { describe, expect, it } from "vitest";
import { cssUrl } from "../src/cssUrl.ts";

describe("cssUrl", () => {
  it("leaves a normal URL alone", () => {
    expect(cssUrl("/the-hollow/bg_hall.webp")).toBe('url("/the-hollow/bg_hall.webp")');
    expect(cssUrl("data:image/png;base64,AAA+/=")).toBe('url("data:image/png;base64,AAA+/=")');
  });
  it("escapes quotes, backslashes and line breaks so the string cannot end early", () => {
    expect(cssUrl('a");color:red;x:("')).toBe('url("a\\");color:red;x:(\\"")');
    expect(cssUrl("a\\b")).toBe('url("a\\\\b")');
    expect(cssUrl("a\nb")).toBe('url("a\\a b")');
  });
});
