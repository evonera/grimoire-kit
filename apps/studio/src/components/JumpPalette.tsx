import { Download, Layers, Map as MapIcon, Plus } from "lucide-react";
import type { Id, Story } from "@grimoire/engine";
import { useReturnFocus } from "../lib/focus";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";

/** Ctrl/Cmd+K palette: jump to a scene or run a common action. */
export function JumpPalette({
  open,
  onOpenChange,
  story,
  onPick,
  onAdd,
  onMap,
  onExport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  story: Story;
  onPick: (id: Id) => void;
  onAdd: () => void;
  onMap: () => void;
  onExport: () => void;
}) {
  const returnFocus = useReturnFocus(open);
  const run = (f: () => void) => () => {
    onOpenChange(false);
    f();
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Jump to scene" description="Type to filter scenes and actions." onCloseAutoFocus={returnFocus}>
      <CommandInput placeholder="Jump to a scene or run an action…" aria-label="Search scenes and actions" />
      <CommandList>
        <CommandEmpty>No scene or action matches.</CommandEmpty>
        <CommandGroup heading="Scenes">
          {Object.keys(story.nodes).map((id) => (
            <CommandItem key={id} value={`${id} ${story.nodes[id]?.lines[0]?.text ?? ""}`} onSelect={run(() => onPick(id))}>
              <Layers />
              <span className="font-medium">{id}</span>
              <span className="truncate text-muted-foreground">{story.nodes[id]?.lines[0]?.text}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Actions">
          <CommandItem onSelect={run(onAdd)}>
            <Plus /> Add a scene
          </CommandItem>
          <CommandItem onSelect={run(onMap)}>
            <MapIcon /> Open the map
          </CommandItem>
          <CommandItem onSelect={run(onExport)}>
            <Download /> Export story.json
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
