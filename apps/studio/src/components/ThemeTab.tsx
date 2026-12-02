import { useState } from "react";
import { THEME_FONTS, THEME_PRESETS, MIN_CONTRAST, effectiveTheme } from "@grimoire/engine";
import type { Story, ThemeObject } from "@grimoire/engine";
import { Button } from "./ui/button";
import { CommitInput, Field, Pick, Section } from "./kit";
import { HudEditor } from "./HudEditor";
import type { Update } from "./kit";
import { choosePreset, editTheme, themeContrast, themeOf, withTheme } from "../lib/themeEdit";
import type { ThemeEdit } from "../lib/themeEdit";

const FONT_NAMES: Record<string, string> = { sans: "Sans (clean)", serif: "Serif (book)", book: "Old book (Baskerville)", mono: "Monospace (typewriter)" };
const COLOURS = [
  ["bg", "Background"],
  ["text", "Text"],
  ["accent", "Accent (buttons, highlights)"],
] as const;

/** Colours, font and presets for the story's own look (meta.theme). The preview beside it shows the result. */
export function ThemeTab({ story, update }: { story: Story; update: Update }) {
  const theme = themeOf(story);
  const eff = effectiveTheme(theme);
  const ratio = themeContrast(theme);
  const [refusal, setRefusal] = useState("");

  const apply = (r: ThemeEdit, key?: string): void => {
    if (!r.ok) return setRefusal(r.message);
    setRefusal("");
    update((s) => withTheme(s, r.theme), key, "Change theme");
  };
  const change = (patch: Partial<Record<keyof ThemeObject, string | undefined>>, key: string): void => apply(editTheme(theme, patch), `theme:${key}`);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">Give this story its own look and status bars. Pick a preset, or set the colours and font. The preview shows it at once, and Undo works.</p>
      {typeof story.meta.theme === "string" && <p className="text-xs text-muted-foreground">This story has an old theme label (“{story.meta.theme}”). It has no effect. Changing anything here replaces it.</p>}
      <Section title="Presets">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Theme presets">
          {Object.entries(THEME_PRESETS).map(([name, p]) => (
            <Button key={name} variant="outline" size="sm" aria-pressed={theme.preset === name && !theme.bg && !theme.text && !theme.accent && !theme.font} onClick={() => apply(choosePreset(name), `theme:preset`)}>
              <span aria-hidden className="inline-block size-3 rounded-full border" style={{ background: p.accent }} /> {name}
            </Button>
          ))}
          <Button variant="outline" size="sm" disabled={!story.meta.theme || typeof story.meta.theme === "string"} onClick={() => apply({ ok: true, theme: undefined }, "theme:preset")}>
            Default look
          </Button>
        </div>
      </Section>
      <Section title="Colours">
        <div className="grid gap-3 sm:grid-cols-3">
          {COLOURS.map(([k, label]) => (
            <Field key={k} label={label}>
              {(id) => (
                <div className="flex items-center gap-2">
                  <input
                    id={id}
                    type="color"
                    aria-label={`${label} colour picker`}
                    data-touch-target
                    className="h-8 w-10 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
                    value={eff[k] ?? "#000000"}
                    onChange={(e) => change({ [k]: e.target.value.toLowerCase() }, k)}
                  />
                  <CommitInput
                    aria-label={`${label} as #rrggbb`}
                    maxLength={7}
                    className="font-mono"
                    value={eff[k] ?? ""}
                    onCommit={(v) => {
                      const r = editTheme(theme, { [k]: v.trim() });
                      if (!r.ok) return r.message;
                      apply(r, `theme:${k}`);
                    }}
                  />
                </div>
              )}
            </Field>
          ))}
        </div>
        <p role="status" className={ratio !== undefined && ratio < MIN_CONTRAST ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {ratio === undefined ? "Set a background and a text colour to see how readable they are." : `Text on background: ${ratio.toFixed(1)}:1 (${ratio >= 7 ? "great" : "good"}, needs ${MIN_CONTRAST}:1 or more).`}
        </p>
        {refusal && (
          <p role="alert" className="text-sm text-destructive">
            Not changed. {refusal}
          </p>
        )}
      </Section>
      <Section title="Font">
        <Field label="Story font" hint="One of four safe font stacks. Your own font files are not supported.">
          {(id) => (
            <Pick id={id} value={theme.font ?? eff.font ?? ""} onChange={(e) => change({ font: e.target.value }, "font")}>
              <option value="">Default</option>
              {Object.keys(THEME_FONTS).map((f) => (
                <option key={f} value={f}>
                  {FONT_NAMES[f] ?? f}
                </option>
              ))}
            </Pick>
          )}
        </Field>
      </Section>
      <HudEditor story={story} update={update} />
    </div>
  );
}
