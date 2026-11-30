import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Story, VariableDef } from "@grimoire/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CommitInput, Empty, Pick, Section } from "./kit";
import type { Update } from "./kit";
import { LIMITS } from "@/lib/limits";
import { defaultVar, normalizeVar, undeclaredVars } from "@/lib/ops";

type T = VariableDef["type"];

export function VariablesTab({ story, update }: { story: Story; update: Update }) {
  const entries = Object.entries(story.variables);
  const missing = undeclaredVars(story);
  const [type, setType] = useState<T>("number");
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Start value</TableHead>
                <TableHead>Min</TableHead>
                <TableHead>Max</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(([name, def]) => (
                <TableRow key={name} className="align-top">
                  <TableCell className="font-mono">{name}</TableCell>
                  <TableCell>
                    <Pick aria-label={`${name} type`} value={def.type} onChange={(e) => set(name, defaultVar(e.target.value as T))}>
                      <option value="number">number</option>
                      <option value="boolean">flag (true/false)</option>
                      <option value="string">text</option>
                    </Pick>
                  </TableCell>
                  <TableCell>
                    {def.type === "number" && <Input aria-label={`${name} start value`} type="number" value={def.initial} onChange={(e) => set(name, { ...def, initial: Number(e.target.value) }, "initial")} />}
                    {def.type === "boolean" && (
                      <Pick aria-label={`${name} start value`} value={String(def.initial)} onChange={(e) => set(name, { ...def, initial: e.target.value === "true" })}>
                        <option value="false">false</option>
                        <option value="true">true</option>
                      </Pick>
                    )}
                    {def.type === "string" && <Input aria-label={`${name} start value`} maxLength={LIMITS.name} value={def.initial} onChange={(e) => set(name, { ...def, initial: e.target.value }, "initial")} />}
                  </TableCell>
                  <TableCell>
                    {def.type === "number" && (
                      <Input aria-label={`${name} minimum`} type="number" placeholder="none" value={def.min ?? ""} onChange={(e) => {
                        const { min: _m, ...rest } = def;
                        set(name, e.target.value === "" ? rest : { ...rest, min: Number(e.target.value) }, "min");
                      }} />
                    )}
                  </TableCell>
                  <TableCell>
                    {def.type === "number" && (
                      <Input aria-label={`${name} maximum`} type="number" placeholder="none" value={def.max ?? ""} onChange={(e) => {
                        const { max: _m, ...rest } = def;
                        set(name, e.target.value === "" ? rest : { ...rest, max: Number(e.target.value) }, "max");
                      }} />
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete variable ${name}`}
                      onClick={() =>
                        update((s) => {
                          const { [name]: _gone, ...variables } = s.variables;
                          return { ...s, variables };
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className="flex items-end gap-2 border-t pt-3">
          <div className="grid w-56 gap-1">
            <label className="text-xs text-muted-foreground" htmlFor="new-var">
              New variable
            </label>
            <CommitInput
              id="new-var"
              validate="id"
              value=""
              placeholder="e.g. courage"
              maxLength={LIMITS.name}
              onCommit={(name) => {
                if (name in story.variables) return "That variable already exists.";
                update((s) => ({ ...s, variables: { ...s.variables, [name]: defaultVar(type) } }));
              }}
            />
          </div>
          <Pick aria-label="New variable type" className="w-40" value={type} onChange={(e) => setType(e.target.value as T)}>
            <option value="number">number</option>
            <option value="boolean">flag</option>
            <option value="string">text</option>
          </Pick>
          <Plus className="mb-2.5 size-4 text-muted-foreground" aria-hidden />
        </div>
        <p className="text-xs text-muted-foreground">Type a name and press Enter. Changing a type resets its start value.</p>
      </Section>
    </div>
  );
}
