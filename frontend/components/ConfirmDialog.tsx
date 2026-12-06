"use client";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Confirmer", destructive = true, onConfirm }: {
  open: boolean; onOpenChange: (v: boolean) => void;
  title: string; description?: string; confirmLabel?: string; destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);

  async function handle() {
    setBusy(true);
    try { await onConfirm(); onOpenChange(false); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Annuler</Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={handle} loading={busy}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
