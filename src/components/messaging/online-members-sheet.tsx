"use client";

import { useEffect, useState } from "react";
import { ProfileAvatar } from "@/components/profile-avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type OnlineMember = { id: string; label: string; avatar: string | null; isMe: boolean };

/** Panneau « Membres en ligne » : « Prénom N. » et photo si le membre l’a rendue visible au réseau. */
export function OnlineMembersSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [members, setMembers] = useState<OnlineMember[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const load = async () => {
      try {
        const res = await fetch("/api/messaging/online", { cache: "no-store", signal: ctrl.signal });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { members?: OnlineMember[] };
        setMembers(data.members ?? []);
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

  const count = members?.length ?? 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-sm flex flex-col p-0 overflow-hidden">
        <SheetHeader className="relative p-5 pb-4 border-b border-gray-100 dark:border-white/10 bg-gradient-to-br from-emerald-50 via-white to-amber-50/60 dark:from-emerald-950/40 dark:via-transparent dark:to-transparent">
          <SheetTitle className="flex items-center gap-2.5 text-winelio-dark">
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            En ligne maintenant
            {members && (
              <span className="ml-1 tabular-nums text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                {count}
              </span>
            )}
          </SheetTitle>
          <SheetDescription>Membres de la communauté Winelio connectés en ce moment</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-3">
          {failed ? (
            <p role="alert" className="p-4 text-sm text-red-600">
              Liste indisponible pour le moment.
            </p>
          ) : !members ? (
            <ul aria-hidden="true" className="space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl p-2.5">
                  <span className="h-10 w-10 rounded-full bg-gray-100 dark:bg-white/10 animate-pulse" />
                  <span className="h-3.5 w-28 rounded-full bg-gray-100 dark:bg-white/10 animate-pulse" />
                </li>
              ))}
            </ul>
          ) : count === 0 ? (
            <p className="p-6 text-center text-sm text-winelio-gray">Personne d’autre n’est en ligne pour l’instant.</p>
          ) : (
            <ul aria-live="polite" className="space-y-1.5">
              {members.map((m, i) => (
                <li
                  key={m.id}
                  className="group animate-fade-up motion-reduce:animate-none flex items-center gap-3 rounded-2xl p-2.5 border border-transparent transition-all duration-200 hover:bg-white hover:border-gray-100 hover:shadow-sm hover:-translate-y-px dark:hover:bg-white/5 dark:hover:border-white/10"
                  style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}
                >
                  <span className="relative shrink-0">
                    <ProfileAvatar
                      name={m.label}
                      avatar={m.avatar}
                      className="h-10 w-10 ring-2 ring-white dark:ring-transparent transition-transform duration-200 group-hover:scale-105"
                      initialsClassName="text-white font-bold text-sm"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-gray-900"
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-winelio-dark">{m.label}</span>
                  {m.isMe && (
                    <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-winelio-orange/10 text-winelio-orange">
                      Vous
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="px-5 py-3 border-t border-gray-100 dark:border-white/10 text-[11px] leading-relaxed text-winelio-gray">
          Seuls le prénom, l’initiale du nom et la photo (si elle est visible par le réseau) sont affichés. Vous pouvez masquer votre présence dans
          vos préférences (« Apparaître en ligne »).
        </p>
      </SheetContent>
    </Sheet>
  );
}
