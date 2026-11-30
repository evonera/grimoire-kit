import { useEffect, useId, useState } from "react";
import type { ReactNode, SelectHTMLAttributes } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { isId } from "@/lib/ids";
import type { Story } from "@grimoire/engine";

/** Apply an edit to the story. Edits with the same `key` in quick succession form one undo step. */
export type Update = (f: (s: Story) => Story, key?: string) => void;

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-3 rounded-lg border bg-card/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-wide text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">{children}</p>;
}

/** A native select: keyboard and screen-reader friendly, and no empty-value quirks. */
export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn("h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50", className)}
    />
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
  return <span className={cn("text-[11px] tabular-nums", near ? "text-amber-400" : "text-muted-foreground")}>{value.length}/{max}</span>;
}
