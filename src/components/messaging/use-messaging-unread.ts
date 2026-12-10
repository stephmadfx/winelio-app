"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

let cachedCount = 0;
let lastFetchedAt = 0;
let inflight: Promise<number> | null = null;
const listeners = new Set<(count: number) => void>();

// Présence calculée côté serveur (voir src/lib/messaging-presence.ts) : aucun canal Realtime.
let cachedOnlineCount = 0;
const onlineListeners = new Set<(count: number) => void>();

function publishOnlineCount(next: number) {
  if (next === cachedOnlineCount) return;
  cachedOnlineCount = next;
  for (const fn of onlineListeners) fn(next);
}

// Recommandations en cours : même synthèse, même rythme (60 s) que la présence.
let cachedActiveRecoCount = 0;
const activeRecoListeners = new Set<(count: number) => void>();

function publishActiveRecoCount(next: number) {
  if (next === cachedActiveRecoCount) return;
  cachedActiveRecoCount = next;
  for (const fn of activeRecoListeners) fn(next);
}

async function fetchUnreadSummary(force = false): Promise<number> {
  const now = Date.now();
  if (!force && now - lastFetchedAt < 8_000) {
    return cachedCount;
  }
  if (inflight) return inflight;

  inflight = fetch("/api/messaging/channels?summary=1", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) {
        if (res.status === 401) {
          publishOnlineCount(0);
          publishActiveRecoCount(0);
        }
        return cachedCount;
      }
      const data = (await res.json()) as {
        eligible?: boolean;
        unreadCount?: number;
        inAppBadges?: boolean;
        onlineCount?: number;
        activeRecoCount?: number;
      };
      publishOnlineCount(data.eligible ? Number(data.onlineCount ?? 0) : 0);
      publishActiveRecoCount(data.eligible ? Number(data.activeRecoCount ?? 0) : 0);
      const next = data.inAppBadges === false ? 0 : Number(data.unreadCount ?? 0);
      cachedCount = next;
      lastFetchedAt = Date.now();
      for (const fn of listeners) fn(next);
      return next;
    })
    .catch(() => cachedCount)
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function notifyMessagingSync(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("winelio:messaging-sync"));
}

export function useMessagingUnread(): number {
  const pathname = usePathname();
  const [count, setCount] = useState(cachedCount);

  useEffect(() => {
    listeners.add(setCount);
    void fetchUnreadSummary(false);

    const onSync = () => {
      void fetchUnreadSummary(true);
    };
    const onFocus = () => {
      void fetchUnreadSummary(false);
    };

    window.addEventListener("winelio:messaging-sync", onSync);
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchUnreadSummary(true);
      }
    }, 60_000);

    return () => {
      listeners.delete(setCount);
      window.removeEventListener("winelio:messaging-sync", onSync);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    void fetchUnreadSummary(false);
  }, [pathname]);

  return count;
}

/** Nombre de membres en ligne (rafraîchi avec la synthèse messagerie). */
export function useCommunityOnlineCount(): number {
  const [onlineCount, setOnlineCount] = useState(cachedOnlineCount);

  useEffect(() => {
    onlineListeners.add(setOnlineCount);
    setOnlineCount(cachedOnlineCount);
    void fetchUnreadSummary(false);

    return () => {
      onlineListeners.delete(setOnlineCount);
    };
  }, []);

  return onlineCount;
}

/** Nombre de recommandations en cours dans la communauté (rafraîchi avec la synthèse messagerie). */
export function useCommunityActiveRecoCount(): number {
  const [count, setCount] = useState(cachedActiveRecoCount);

  useEffect(() => {
    activeRecoListeners.add(setCount);
    setCount(cachedActiveRecoCount);
    void fetchUnreadSummary(false);

    return () => {
      activeRecoListeners.delete(setCount);
    };
  }, []);

  return count;
}
