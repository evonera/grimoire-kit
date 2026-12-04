import { describe, expect, it } from "vitest";
import type { Story } from "@grimoire/engine";
import { buildHtml, exportHtml, failedAssetsMessage, HTML_WARN_BYTES, inlineAssets, jsonForScript } from "../src/lib/exportHtml.ts";
import type { Fetcher } from "../src/lib/exportHtml.ts";
import { withCredits } from "../src/lib/ai/disclosure.ts";
import { TEMPLATES } from "../src/templates/index.ts";

const story = (extra: Partial<Story> = {}): Story =>
  ({ meta: { title: "T", start: "a" }, variables: {}, nodes: { a: { lines: [{ text: "hi" }] } }, ...extra }) as unknown as Story;

const fakeFetch = (files: Record<string, Uint8Array>): Fetcher => async (url) => {
  const f = files[url];
  return { ok: !!f, headers: { get: () => "text/plain" }, arrayBuffer: async () => (f ?? new Uint8Array()).buffer as ArrayBuffer };
};

/** The JSON a browser would read back out of the first script tag. */
const readBack = (html: string): Story => JSON.parse(/<script type="application\/json" id="grimoire-story">([\s\S]*?)<\/script>/.exec(html)![1]!);

describe("jsonForScript", () => {
  it("escapes < so </script> and <!-- cannot end or open anything", () => {
    const s = story({ nodes: { a: { lines: [{ text: "x</script><script>alert(1)</script><!-- y" }] } } } as Partial<Story>);
    const out = jsonForScript(s);
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual(s);
  });
});

describe("buildHtml", () => {
  it("keeps hostile story text inside the data block and round-trips it", async () => {
    const text = "</script><img src=x onerror=alert(1)><!-- \u2028 end";
    const s = story({ nodes: { a: { lines: [{ text }] } } } as Partial<Story>);
    const html = await buildHtml(s, "console.log(1)");
    expect(html.match(/<script/g)).toHaveLength(2);
    expect(readBack(html)).toEqual(s);
  });
  it("escapes the title and sets a strict CSP with the script hash", async () => {
    const html = await buildHtml(story({ meta: { title: "<b>&", start: "a" } } as Partial<Story>), "x");
    expect(html).toContain("<title>&lt;b&gt;&amp;</title>");
    expect(html).toMatch(/Content-Security-Policy" content="default-src 'none'; script-src 'sha256-[A-Za-z0-9+/=]+'; .*connect-src 'none'/);
  });
  it("stops player code from closing its script tag", async () => {
    const html = await buildHtml(story(), 'var a="</script><!--";');
    expect(html.match(/<\/script>/g)).toHaveLength(2);
    expect(html).not.toContain("<!--");
  });
});

describe("inlineAssets", () => {
  const files = { "http://h/a.wav": new Uint8Array([1, 2, 3]), "http://h/b.svg": new Uint8Array([60, 115]) };
  it("turns fetched URLs into data URLs, by extension, and leaves data URLs alone", async () => {
    const s = story({ assets: { images: { b: "http://h/b.svg", d: "data:image/png;base64,AAAA" }, music: { m: "http://h/a.wav" }, sfx: { x: "http://h/a.wav" } } });
    const r = await inlineAssets(s, fakeFetch(files));
    expect(r.failed).toEqual([]);
    expect(r.story.assets?.images?.b).toBe("data:image/svg+xml;base64,PHM=");
    expect(r.story.assets?.images?.d).toBe("data:image/png;base64,AAAA");
    expect(r.story.assets?.music?.m).toBe("data:audio/wav;base64,AQID");
    expect(s.assets?.music?.m).toBe("http://h/a.wav"); // input untouched
  });
  it("lists a missing asset and keeps its URL", async () => {
    const r = await inlineAssets(story({ assets: { sfx: { gone: "http://h/gone.wav" } } }), fakeFetch(files));
    expect(r.failed).toEqual(["assets.sfx.gone"]);
    expect(r.story.assets?.sfx?.gone).toBe("http://h/gone.wav");
  });
  it("works with no assets", async () => {
    expect((await inlineAssets(story(), fakeFetch({}))).failed).toEqual([]);
  });
});

describe("exportHtml size", () => {
  it("reports bytes and warns above 10 MB", async () => {
    const big = new Uint8Array(HTML_WARN_BYTES);
    const s = story({ assets: { music: { m: "http://h/big.wav" } } });
    const r = await exportHtml(s, "x", fakeFetch({ "http://h/big.wav": big }));
    expect(r.tooBig).toBe(true);
    expect(r.bytes).toBeGreaterThan(HTML_WARN_BYTES);
    const small = await exportHtml(story(), "x");
    expect(small.tooBig).toBe(false);
    expect(small.bytes).toBe(new TextEncoder().encode(small.html).length);
  });
});

describe("export of real content", () => {
  it("keeps AI credits and loads an AI-drafted story with odd text", async () => {
    const s = story({ meta: { title: "AI", start: "a", author: "Drafted with AI" } } as Partial<Story>);
    const html = await buildHtml(withCredits(s, {}), "x");
    expect(readBack(html).meta.author).toBe("Drafted with AI");
  });
  for (const id of ["hollow", "dungeon"]) {
    it(`${id} template inlines with no failures when its files exist`, async () => {
      const t = TEMPLATES.find((x) => x.id === id)!;
      const s = await t.load();
      const r = await inlineAssets(s, async () => ({ ok: true, headers: { get: () => null }, arrayBuffer: async () => new Uint8Array([1]).buffer as ArrayBuffer }));
      expect(r.failed).toEqual([]);
      expect(JSON.stringify(r.story)).not.toMatch(/"https?:/);
    });
  }
});

describe("failedAssetsMessage", () => {
  it("uses singular and plural and says 'and N more' past 3 names", () => {
    expect(failedAssetsMessage(["a"])).toBe("1 picture or sound was not fetched and is missing from the file (a).");
    expect(failedAssetsMessage(["a", "b", "c"])).toBe("3 pictures or sounds were not fetched and are missing from the file (a, b, c).");
    expect(failedAssetsMessage(["a", "b", "c", "d", "e"])).toContain("(a, b, c and 2 more)");
  });
});
