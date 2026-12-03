import { useEffect, useRef, useState } from "react";
import { Download, TriangleAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { MenubarItem } from "./ui/menubar";
import { BACKUP_WARN, downloadBackup, requestPersist, restoreBackup, sizeLabel } from "../lib/backup";

type Persist = "granted" | "denied" | "unsupported" | "asking";

/** The one warning about browser storage. Used on Home and in the Editor File menu. */
export function StorageWarning({ persist }: { persist?: Persist }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted-foreground" data-testid="storage-warning">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        Your stories are saved only in this browser, and the browser may clear them (private windows, low disk space, or long gaps between visits). Back up all projects to keep a copy.
        {persist === "granted" && " This browser agreed to keep them, which lowers the risk but is not a promise."}
        {persist === "denied" && " This browser did not agree to keep them, so back up often."}
        {persist === "unsupported" && " This browser cannot be asked to keep them."}
      </span>
    </p>
  );
}

async function runBackup() {
  try {
    const r = await downloadBackup();
    if (r.count === 0) toast.info("No stories to back up yet. An empty backup file was saved.");
    else toast.success(`Backed up ${r.count} ${r.count === 1 ? "story" : "stories"} (${sizeLabel(r.bytes)}).`);
    if (r.bytes > BACKUP_WARN) toast.warning(`This backup is large (${sizeLabel(r.bytes)}). Remove unused images and sounds if it will not open elsewhere.`);
  } catch {
    toast.error("Could not make the backup. This browser may be blocking local storage.");
  }
}

/** One File-menu entry plus the shared warning, for the Editor. */
export function BackupMenuItem() {
  return (
    <>
      <MenubarItem onSelect={() => void runBackup()}>
        <Download /> Back up all projects
      </MenubarItem>
      <div className="max-w-64 px-2 py-1.5">
        <StorageWarning />
      </div>
    </>
  );
}

/** Home: back up, restore and the warning. */
/** `otherError` is the page's import error: when one shows up, this panel's own error goes, so only one red message is on screen. `onTry` tells the page a restore began. */
export function BackupPanel({ onRestored, otherError = "", onTry }: { onRestored: () => void; otherError?: string; onTry?: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [persist, setPersist] = useState<Persist>("asking");
  const [error, setError] = useState("");
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    void requestPersist().then(setPersist);
  }, []);
  useEffect(() => {
    if (otherError) setError("");
  }, [otherError]);

  const restore = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    onTry?.();
    try {
      const r = await restoreBackup(f, skip);
      if (!r.ok) return setError(r.message);
      if (r.added === 0 && r.skipped) return void toast.info(`Nothing new to restore: you already have all ${r.skipped}.`);
      toast.success(`Restored ${r.added} ${r.added === 1 ? "story" : "stories"}.${r.renamed ? ` ${r.renamed} had the same id as one here, so both are kept.` : ""}${r.skipped ? ` Skipped ${r.skipped} you already have.` : ""}`);
      onRestored();
    } catch {
      setError("Could not restore. This browser may be blocking local storage.");
    }
  };

  return (
    <section aria-label="Backup" className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => void runBackup()}>
          <Download /> Back up all projects
        </Button>
        <Button variant="outline" size="sm" onClick={() => file.current?.click()}>
          <Upload /> Restore from backup…
        </Button>
        <div className="flex items-center gap-2">
          <Switch id="restore-skip" checked={skip} onCheckedChange={setSkip} />
          <Label htmlFor="restore-skip" className="text-xs text-muted-foreground">
            Skip the ones I already have
          </Label>
        </div>
        <input ref={file} type="file" tabIndex={-1} accept=".json,application/json" className="sr-only" aria-label="Restore from backup file" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <StorageWarning persist={persist === "asking" ? undefined : persist} />
    </section>
  );
}
