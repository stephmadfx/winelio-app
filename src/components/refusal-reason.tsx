"use client";

import { useId, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { REFUSAL_REASON_LIMIT } from "@/lib/constants";

export function RefusalReason({ value, onChange, disabled }: {
  value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const hint = useId();
  return (
    <div className="mb-4 text-left text-sm text-winelio-dark">
      <label className="block font-semibold">
        Motif du refus <span className="font-normal">(facultatif)</span>
        <textarea rows={3} value={value} onChange={e => onChange(e.target.value)}
          disabled={disabled} maxLength={REFUSAL_REASON_LIMIT} aria-describedby={hint}
          placeholder="Ex. Je n’ai pas de disponibilité avant mars."
          className="mt-2 block w-full resize-y rounded-xl border border-gray-300 bg-white p-3 text-base font-normal focus:border-winelio-orange focus:outline-none focus:ring-2 focus:ring-winelio-orange/30" />
      </label>
      <div className="mt-2 flex gap-2 text-xs leading-relaxed text-winelio-gray">
        <p id={hint}>Le recommandeur pourra lire votre motif dans l’application et dans l’e-mail de refus. Évitez les informations personnelles sur le client.</p>
        <span className="shrink-0">{value.length}/{REFUSAL_REASON_LIMIT}</span>
      </div>
    </div>
  );
}

export function RefusalDialog({ open, onClose, onConfirm }: {
  open: boolean; onClose: () => void; onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function close() {
    setReason("");
    setError("");
    onClose();
  }
  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onConfirm(reason);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d’enregistrer votre refus.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !busy) close(); }}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto bg-white p-6 text-winelio-dark sm:max-w-md">
        <DialogTitle>Refuser cette recommandation ?</DialogTitle>
        <DialogDescription>Cette action est définitive. Le recommandeur sera prévenu.</DialogDescription>
        <RefusalReason value={reason} onChange={setReason} disabled={busy} />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" disabled={busy} onClick={close} className="rounded-xl border px-4 py-3 font-semibold">Annuler</button>
          <button type="button" disabled={busy} onClick={confirm} className="rounded-xl bg-red-600 px-4 py-3 font-semibold text-white disabled:opacity-50">
            {busy ? "Enregistrement…" : "Confirmer le refus"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
