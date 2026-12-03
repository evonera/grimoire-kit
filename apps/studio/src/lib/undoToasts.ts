import { toast } from "sonner";

/** Ids of the "Deleted ... Undo" toasts on screen. Any undo or redo makes them stale, so they are dismissed together. */
const live = new Set<string>();
let n = 0;

/** Pass the result as `id` to a delete toast. */
export function trackUndoToast(): string {
  const id = `undo-toast-${++n}`;
  live.add(id);
  return id;
}

export function dismissUndoToasts(): void {
  for (const id of live) toast.dismiss(id);
  live.clear();
}
