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
      {/* Top right, below the 56 px editor header: clear of the menubar, the tab names and the player bar. */}
      <Toaster position="top-right" offset={{ top: 64, right: 16 }} mobileOffset={{ top: 64 }} />
      </AiProvider>
    </TooltipProvider>
  );
}
