"use client";

import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type ActiveRecommendation = {
  id: string;
  referrer: string;
  category: string | null;
  status: string;
  updatedAt: string;
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: "En attente du pro",
  ACCEPTED: "Acceptée",
  CONTACT_MADE: "Contact établi",
  MEETING_SCHEDULED: "RDV fixé",
  QUOTE_SUBMITTED: "Devis soumis",
  QUOTE_VALIDATED: "Devis validé",
  PAYMENT_RECEIVED: "Paiement reçu",
};

const rtf = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

function timeAgo(iso: string): string {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (minutes > -1) return "à l’instant";
  if (minutes > -60) return rtf.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

/** Panneau « Recommandations en cours » : version anonyme (recommandeur « Prénom N. », métier, étape). */
export function ActiveRecommendationsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [recos, setRecos] = useState<ActiveRecommendation[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const load = async () => {
      try {
        const res = await fetch("/api/messaging/active-recommendations", { cache: "no-store", signal: ctrl.signal });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { recommendations?: ActiveRecommendation[] };
        setRecos(data.recommendations ?? []);
        setFailed(false);
      } catch {
        if (!ctrl.signal.aborted) setFailed(true);
      }
    };
    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);
    return () => {
      ctrl.abort();
      window.clearInterval(interval);
    };
  }, [open]);

  const count = recos?.length ?? 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-sm flex flex-col p-0 overflow-hidden">
        <SheetHeader className="relative p-5 pb-4 border-b border-gray-100 dark:border-white/10 bg-gradient-to-br from-orange-50 via-white to-amber-50/60 dark:from-orange-950/40 dark:via-transparent dark:to-transparent">
          <SheetTitle className="flex items-center gap-2.5 text-winelio-dark">
            <span aria-hidden="true">🔥</span>
            Recommandations en cours
            {recos && (
              <span className="ml-1 tabular-nums text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-winelio-orange dark:bg-orange-900/60 dark:text-orange-300">
                {count}
              </span>
            )}
          </SheetTitle>
          <SheetDescription>Ce qui avance en ce moment dans la communauté Winelio</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-3">
          {failed ? (
            <p role="alert" className="p-4 text-sm text-red-600">
              Liste indisponible pour le moment.
            </p>
          ) : !recos ? (
            <ul aria-hidden="true" className="space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="h-14 rounded-2xl bg-gray-100 dark:bg-white/10 animate-pulse" />
              ))}
            </ul>
          ) : count === 0 ? (
            <p className="p-6 text-center text-sm text-winelio-gray">Aucune recommandation en cours pour l’instant.</p>
          ) : (
            <ul aria-live="polite" className="space-y-1.5">
              {recos.map((r, i) => (
                <li
                  key={r.id}
                  className="animate-fade-up motion-reduce:animate-none rounded-2xl p-3 border border-gray-100 dark:border-white/10 bg-white/60 dark:bg-white/5"
                  style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}
                >
                  <p className="text-sm text-winelio-dark truncate">
                    <span className="font-semibold">{r.referrer}</span>
                    <span className="text-winelio-gray"> → </span>
                    {r.category ?? "Professionnel"}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-winelio-gray">
                    <span className="font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-winelio-orange dark:bg-orange-950/50">
                      {STATUS_LABELS[r.status] ?? "En cours"}
                    </span>
                    <span>{timeAgo(r.updatedAt)}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="px-5 py-3 border-t border-gray-100 dark:border-white/10 text-[11px] leading-relaxed text-winelio-gray">
          Affichage anonyme : seuls le prénom et l’initiale du recommandeur, le métier du professionnel et l’étape sont visibles. Jamais le
          prospect ni le montant. En mode invisible, vous apparaissez comme « Un membre ».
        </p>
      </SheetContent>
    </Sheet>
  );
}
