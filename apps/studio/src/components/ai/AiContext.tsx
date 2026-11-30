import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import AiWorker from "../../ai.worker.ts?worker&inline";
import { AiClient } from "../../lib/ai/client";
import { AiSettingsDialog } from "./AiSettingsDialog";

/**
 * One AI worker and client for the whole tab. `?ai=fake` switches the worker
 * to the fake provider (no network, no key, no cost) for demos and tests.
 */
interface AiCtx {
  client: AiClient;
  openSettings: () => void;
}

const Ctx = createContext<AiCtx | null>(null);

export function AiProvider({ children }: { children: ReactNode }) {
  const client = useMemo(() => new AiClient(new AiWorker(), new URLSearchParams(location.search).get("ai") === "fake"), []);
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ client, openSettings: () => setOpen(true) }), [client]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <AiSettingsDialog open={open} onOpenChange={setOpen} client={client} />
    </Ctx.Provider>
  );
}

/** The AI client, re-rendering when key status or spend changes. */
export function useAi(): AiCtx & { tick: number } {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAi outside AiProvider");
  const [tick, setTick] = useState(0);
  useEffect(() => ctx.client.subscribe(() => setTick((t) => t + 1)), [ctx.client]);
  return { ...ctx, tick };
}
