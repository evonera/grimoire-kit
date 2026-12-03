import type { ReactNode } from "react";
import { useReturnFocus } from "../lib/focus";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";

export interface ConfirmState {
  title: string;
  body: ReactNode;
  action: string;
  run: () => void;
  /** Deletes something: the action button is red, not the gold primary. */
  destructive?: boolean;
}

/** One confirm dialog for every destructive action. Escape cancels. */
export function Confirm({ state, onClose }: { state: ConfirmState | null; onClose: () => void }) {
  // The dialog is opened from code, not from a Radix trigger, so remember what had focus and give it back on close.
  const returnFocus = useReturnFocus(state !== null);
  return (
    <AlertDialog open={state !== null} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent
        onCloseAutoFocus={returnFocus}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{state?.title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{state?.body}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={state?.destructive ? "destructive" : "default"}
            onClick={() => {
              state?.run();
              onClose();
            }}
          >
            {state?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
