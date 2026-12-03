import { useState } from "react";
import { withoutVariable } from "../lib/hudEdit";
import { Plus, Trash2 } from "lucide-react";
import { isId } from "../lib/ids";
import type { Story, VariableDef } from "@grimoire/engine";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Empty, Pick, Section } from "./kit";
import type { Update } from "./kit";
import { LIMITS } from "../lib/limits";
import { defaultVar, normalizeVar, undeclaredVars } from "../lib/ops";

type T = VariableDef["type"];

export function VariablesTab({ story, update }: { story: Story; update: Update }) {
  const entries = Object.entries(story.variables);
  const missing = undeclaredVars(story);
  const [type, setType] = useState<T>("number");
  const [newName, setNewName] = useState("");
  const [newErr, setNewErr] = useState("");
  const set = (name: string, def: VariableDef, key?: string) => update((s) => ({ ...s, variables: { ...s.variables, [name]: normalizeVar(def) } }), key ? `var:${name}:${key}` : undefined);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">Variables hold numbers, flags or text that choices can read and change. They are declared automatically when you use one in a condition or effect.</p>
      {missing.length > 0 && (
        <Section title="Used but not declared">
          <ul className="grid gap-2">
            {missing.map((m) => (
              <li key={m} className="flex items-center justify-between gap-2 text-sm">
                <code>{m}</code>
                <Button size="sm" variant="outline" onClick={() => update((s) => ({ ...s, variables: { ...s.variables, [m]: defaultVar("number") } }))}>
                  Declare as number
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="Variables">
        {entries.length === 0 && <Empty>No variables yet. Add a condition or an effect to a choice and one appears here.</Empty>}
        {entries.length > 0 && (
          <div className="@container">
          {/* Under 36rem each variable becomes a small card: label above each field, nothing off-screen. */}
          <Table className="@max-xl:block @max-xl:[&_thead]:hidden @max-xl:[&_tbody]:grid @max-xl:[&_tbody]:gap-3 @max-xl:[&_tr]:grid @max-xl:[&_tr]:grid-cols-[1fr_1fr_auto] @max-xl:[&_tr]:items-end @max-xl:[&_tr]:gap-2 @max-xl:[&_tr]:rounded-md @max-xl:[&_tr]:border @max-xl:[&_tr]:p-3 @max-xl:[&_td]:block @max-xl:[&_td]:p-0 @max-xl:[&_td:empty]:hidden @max-xl:[&_td[data-label]]:before:mb-1 @max-xl:[&_td[data-label]]:before:block @max-xl:[&_td[data-label]]:before:text-xs @max-xl:[&_td[data-label]]:before:text-muted-foreground @max-xl:[&_td[data-label]]:before:content-[attr(data-label)] @max-xl:[&_td:first-child]:col-span-2 @max-xl:[&_td:first-child]:self-center">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Start value</TableHead>
                <TableHead>Min</TableHead>
                <TableHead>Max</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([name, def]) => (
                <TableRow key={name} className="align-top">
                  <TableCell className="font-mono">{name}</TableCell>
                  <TableCell data-label="Type" className="@max-xl:col-span-3 @max-xl:row-start-2">
                    <Pick aria-label={`${name} type`} value={def.type} onChange={(e) => set(name, defaultVar(e.target.value as T))}>
                      <option value="number">number</option>
                      <option value="boolean">flag (true/false)</option>
                      <option value="string">text</option>
                    </Pick>
                  </TableCell>
                  <TableCell data-label="Start value" className="@max-xl:col-span-3 @max-xl:row-start-3">
                    {def.type === "number" && <Input aria-label={`${name} start value`} type="number" value={def.initial} onChange={(e) => set(name, { ...def, initial: Number(e.target.value) }, "initial")} />}
                    {def.type === "boolean" && (
                      <Pick aria-label={`${name} start value`} value={String(def.initial)} onChange={(e) => set(name, { ...def, initial: e.target.value === "true" })}>
                        <option value="false">false</option>
                        <option value="true">true</option>
                      </Pick>
                    )}
                    {def.type === "string" && <Input aria-label={`${name} start value`} maxLength={LIMITS.name} value={def.initial} onChange={(e) => set(name, { ...def, initial: e.target.value }, "initial")} />}
                  </TableCell>
                  <TableCell data-label="Min" className="@max-xl:row-start-4">
                    {def.type === "number" && (
                      <Input aria-label={`${name} minimum`} type="number" placeholder="none" value={def.min ?? ""} onChange={(e) => {
                        const { min: _m, ...rest } = def;
                        set(name, e.target.value === "" ? rest : { ...rest, min: Number(e.target.value) }, "min");
                      }} />
                    )}
                  </TableCell>
                  <TableCell data-label="Max" className="@max-xl:row-start-4">
                    {def.type === "number" && (
                      <Input aria-label={`${name} maximum`} type="number" placeholder="none" value={def.max ?? ""} onChange={(e) => {
                        const { max: _m, ...rest } = def;
                        set(name, e.target.value === "" ? rest : { ...rest, max: Number(e.target.value) }, "max");
                      }} />
                    )}
                  </TableCell>
                  <TableCell className="@max-xl:col-start-3 @max-xl:row-start-1 @max-xl:justify-self-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete variable ${name}`}
                      onClick={() =>
                        update((s) => withoutVariable(s, name))
                      }
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        )}
        <form
          className="flex flex-wrap items-start gap-2 border-t pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const name = newName.trim();
            if (!isId(name)) return setNewErr("Lowercase letters, digits and _ only, starting with a letter.");
            if (name in story.variables) return setNewErr("That variable already exists.");
            update((s) => ({ ...s, variables: { ...s.variables, [name]: defaultVar(type) } }));
            setNewName("");
            setNewErr("");
            // The Add button disables once the field is empty: keep focus in the field for the next name.
            document.getElementById("new-var")?.focus();
          }}
        >
          <div className="grid w-full gap-1 sm:w-56">
            <label className="text-xs text-muted-foreground" htmlFor="new-var">
              New variable
            </label>
            <Input id="new-var" placeholder="e.g. courage" maxLength={LIMITS.name} value={newName} aria-invalid={newErr ? true : undefined} aria-describedby={newErr ? "new-var-err" : undefined} onChange={(e) => { setNewName(e.target.value); setNewErr(""); }} />
            {newErr && (
              <p id="new-var-err" role="alert" className="text-xs text-destructive">
                {newErr}
              </p>
            )}
          </div>
          <div className="grid w-full gap-1 sm:w-40">
            <label className="text-xs text-muted-foreground" htmlFor="new-var-type">
              Type
            </label>
            <Pick id="new-var-type" value={type} onChange={(e) => setType(e.target.value as T)}>
              <option value="number">number</option>
              <option value="boolean">flag</option>
              <option value="string">text</option>
            </Pick>
          </div>
          <Button type="submit" variant="outline" className="w-full sm:mt-5 sm:w-auto" disabled={newName.trim() === ""}>
            <Plus /> Add variable
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">Changing a type resets its start value.</p>
      </Section>
    </div>
  );
}
