import { Fragment } from "react";
import type { ReactNode } from "react";
import type { Id } from "@grimoire/engine";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from "./ui/context-menu";
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut } from "./ui/dropdown-menu";
import { MenubarItem, MenubarSeparator, MenubarShortcut } from "./ui/menubar";

/** One scene action. The Editor builds the list once, so the ⋯ menu and the right-click menu cannot drift. */
export interface SceneAction {
  key: "play" | "start" | "improve" | "delete";
  label: string;
  icon: ReactNode;
  run: () => void;
  disabled?: boolean;
  destructive?: boolean;
  shortcut?: string;
  /** Draw a separator above this item. */
  split?: boolean;
}
export type SceneActionsFor = (id: Id) => SceneAction[];

/** The items inside a DropdownMenuContent. */
export function SceneDropdownItems({ items }: { items: SceneAction[] }) {
  return items.map((a) => (
    <Fragment key={a.key}>
      {a.split && <DropdownMenuSeparator />}
      <DropdownMenuItem variant={a.destructive ? "destructive" : "default"} disabled={a.disabled} onSelect={a.run}>
        {a.icon} {a.label}
        {a.shortcut && <DropdownMenuShortcut>{a.shortcut}</DropdownMenuShortcut>}
      </DropdownMenuItem>
    </Fragment>
  ));
}

/** The items inside the editor menubar's Scene menu. */
export function SceneMenubarItems({ items }: { items: SceneAction[] }) {
  return items.map((a) => (
    <Fragment key={a.key}>
      {a.split && <MenubarSeparator />}
      <MenubarItem variant={a.destructive ? "destructive" : "default"} disabled={a.disabled} onSelect={a.run}>
        {a.icon} {a.label}
        {a.shortcut && <MenubarShortcut>{a.shortcut}</MenubarShortcut>}
      </MenubarItem>
    </Fragment>
  ));
}

/** Right-click (or Shift F10, or the context-menu key) on a scene row or map node. */
export function SceneContextMenu({ id, actions, children }: { id: Id; actions: SceneActionsFor; children: ReactNode }) {
  return (
    <ContextMenu>
      <ContextMenuTrigger
        asChild
        onKeyDown={(e) => {
          // Shift F10 and the menu key open it from the keyboard, the same in every browser.
          if (!((e.shiftKey && e.key === "F10") || e.key === "ContextMenu")) return;
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="min-w-52">
        <ContextMenuLabel className="font-mono text-xs font-normal text-muted-foreground">{id}</ContextMenuLabel>
        {actions(id).map((a) => (
          <Fragment key={a.key}>
            {a.split && <ContextMenuSeparator />}
            <ContextMenuItem variant={a.destructive ? "destructive" : "default"} disabled={a.disabled} onSelect={a.run}>
              {a.icon} {a.label}
              {a.shortcut && <ContextMenuShortcut>{a.shortcut}</ContextMenuShortcut>}
            </ContextMenuItem>
          </Fragment>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}
