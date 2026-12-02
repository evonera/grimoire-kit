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
      {/* Top centre, below the 56 px editor header, so a toast covers neither the menubar nor the player bar. */}
      <Toaster position="top-center" offset={{ top: 64 }} mobileOffset={{ top: 64 }} />
      </AiProvider>
    </TooltipProvider>
  );
}
