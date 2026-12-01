import type { ReactNode } from "react";
import { ChevronDown, GitBranch, HelpCircle, Lock, MessagesSquare, Plus, Repeat, Scale } from "lucide-react";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { SNIPPETS } from "../lib/snippets";
import type { SnippetId } from "../lib/snippets";

export const SNIPPET_ICONS: Record<SnippetId, ReactNode> = {
  dialogue: <MessagesSquare />,
  fork: <GitBranch />,
  gated: <Lock />,
  quiz: <HelpCircle />,
  stat_ending: <Scale />,
  hub: <Repeat />,
};

/** "Add" menu: an empty scene, or a ready-made structure after the selected scene. */
export function SnippetMenu({ at, onEmpty, onSnippet, label = "Add", size = "sm" }: { at: string; onEmpty?: () => void; onSnippet: (id: SnippetId) => void; label?: string; size?: "sm" | "default" }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size={size} variant="outline" aria-label={`${label}: a scene or a ready-made structure after "${at}"`}>
          <Plus /> {label} <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        {onEmpty && (
          <>
            <DropdownMenuItem onSelect={onEmpty}>
              <Plus /> Empty scene
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel className="text-xs text-muted-foreground">New scenes go after "{at}"; Dialogue exchange adds lines to it</DropdownMenuLabel>
        {SNIPPETS.map((s) => (
          <DropdownMenuItem key={s.id} onSelect={() => onSnippet(s.id)} className="items-start">
            {SNIPPET_ICONS[s.id]}
            <span className="grid">
              <span className="font-medium">{s.label}</span>
              <span className="text-xs text-muted-foreground">{s.hint}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
