import { useState } from "react";
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { AiProvider } from "./components/ai/AiContext";
import { Editor } from "./components/Editor";
import { Home } from "./components/Home";
import type { Project } from "./lib/db";

export function App() {
  const [open, setOpen] = useState<Project | null>(null);
  return (
    <TooltipProvider>
      <AiProvider>
      {open ? <Editor key={open.id} project={open} onHome={() => setOpen(null)} /> : <Home onOpen={setOpen} />}
      <Toaster position="bottom-center" />
      </AiProvider>
    </TooltipProvider>
  );
}
