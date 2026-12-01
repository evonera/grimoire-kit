import { Children, isValidElement, useEffect, useId, useState } from "react";
import type { ChangeEvent, ReactElement, ReactNode } from "react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Empty as EmptyBox, EmptyDescription, EmptyHeader } from "./ui/empty";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { cn } from "../lib/utils";
import { isId } from "../lib/ids";
import type { Story } from "@grimoire/engine";

/** Apply an edit to the story. Edits with the same `key` in quick succession form one undo step. */
export type Update = (f: (s: Story) => Story, key?: string, label?: string) => void;

/** A labelled control. `aside` sits at the end of the label row (a status badge, for example). */
export function Field({ label, hint, aside, children, className }: { label: string; hint?: string; aside?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("grid gap-1.5", className)}>
      <div className="flex min-h-5 items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </Label>
        {aside}
      </div>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="grid gap-3">{children}</CardContent>
    </Card>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <EmptyBox className="border border-dashed p-4">
      <EmptyHeader>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </EmptyBox>
  );
}

const NONE = "__none__";

interface PickProps {
  value: string;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
  id?: string;
  className?: string;
  disabled?: boolean;
  /** Full text on hover, for values cut off by a narrow trigger. */
  title?: string;
  "aria-label"?: string;
}

/**
 * shadcn Select that takes <option> children, so call sites read like a native
 * select. Empty-string values are mapped to a sentinel because Radix forbids them.
 */
export function Pick({ value, onChange, children, id, className, disabled, title, ...aria }: PickProps) {
  const options: Array<{ value: string; label: ReactNode }> = [];
  const walk = (nodes: ReactNode): void => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return;
      const el = child as ReactElement<{ value?: string; children?: ReactNode }>;
      if (el.type === "option") {
        const label = el.props.children;
        options.push({ value: el.props.value ?? (typeof label === "string" ? label : String(label ?? "")), label });
      } else if (el.props.children) walk(el.props.children);
    });
  };
  walk(children);
  const emit = (v: string): void => onChange({ target: { value: v === NONE ? "" : v } } as ChangeEvent<HTMLSelectElement>);
  return (
    <Select value={value === "" ? NONE : value} onValueChange={emit} disabled={disabled}>
      <SelectTrigger id={id} title={title} aria-label={aria["aria-label"]} className={cn("w-full min-w-0", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value === "" ? NONE : o.value} value={o.value === "" ? NONE : o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Text input that keeps its own draft and commits on blur or Enter. Used for
 * ids, where every keystroke would otherwise rename things half way.
 */
export function CommitInput({
  value,
  onCommit,
  validate,
  id,
  className,
  ...rest
}: {
  value: string;
  onCommit: (v: string) => string | void;
  validate?: "id";
  id?: string;
  className?: string;
  maxLength?: number;
  list?: string;
  placeholder?: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft === value) return setError("");
    if (validate === "id" && !isId(draft)) {
      return setError("Lowercase letters, digits and _ only, starting with a letter.");
    }
    const problem = onCommit(draft);
    if (problem) {
      setError(problem);
    } else {
      setError("");
      setDraft(value);
    }
  };
  return (
    <div className="grid gap-1">
      <Input
        {...rest}
        id={id}
        value={draft}
        aria-invalid={error ? true : undefined}
        className={className}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setDraft(value);
            setError("");
          }
        }}
      />
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function Counter({ value, max }: { value: string; max: number }) {
  const near = value.length > max * 0.9;
  return <span className={cn("text-xs tabular-nums", near ? "text-warning" : "text-muted-foreground")}>{value.length}/{max}</span>;
}
