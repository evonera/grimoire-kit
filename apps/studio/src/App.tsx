import { useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Editor } from "@/components/Editor";
import { Home } from "@/components/Home";
import type { Project } from "@/lib/db";

export function App() {
  const [open, setOpen] = useState<Project | null>(null);
  return (
    <TooltipProvider>
      {open ? <Editor key={open.id} project={open} onHome={() => setOpen(null)} /> : <Home onOpen={setOpen} />}
    </TooltipProvider>
  );
}
