import { supabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeAuthorAvatar, SYSTEM_USER_ID } from "@/lib/messaging";

/**
 * Présence « en ligne » côté serveur : un membre est en ligne s'il a appelé la synthèse
 * messagerie (émise toutes les 60 s par l'app ouverte) dans cette fenêtre.
 * ponytail: précision ~1 min ; passer à Realtime privé si les sessions cessent d'être httpOnly.
 */
export const ONLINE_WINDOW_MS = 150_000;

export type OnlineMember = { id: string; label: string; avatar: string | null };

/** « Prénom N. » : jamais le nom complet ni l'e-mail (minimisation RGPD). */
export function shortMemberLabel(firstName?: string | null, lastName?: string | null): string {
  const first = (firstName ?? "").trim();
  const initial = (lastName ?? "").trim().charAt(0).toUpperCase();
  if (!first) return initial ? `Membre ${initial}.` : "Membre Winelio";
  const pretty = first.charAt(0).toLocaleUpperCase("fr") + first.slice(1);
  return initial ? `${pretty} ${initial}.` : pretty;
}

export async function touchPresence(userId: string): Promise<void> {
  await supabaseAdmin
    .from("messaging_presence")
    .upsert({ user_id: userId, last_seen_at: new Date().toISOString() }, { onConflict: "user_id" });
}

export async function clearPresence(userId: string): Promise<void> {
  await supabaseAdmin.from("messaging_presence").delete().eq("user_id", userId);
}

/** Membres actifs vus récemment, hors comptes démo/système et hors mode invisible. */
export async function getOnlineMembers(): Promise<OnlineMember[]> {
  const since = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
  const { data: rows } = await supabaseAdmin
    .from("messaging_presence")
    .select("user_id")
    .gte("last_seen_at", since)
    .limit(500);
  const ids = (rows ?? []).map((r) => r.user_id as string);
  if (ids.length === 0) return [];

  const [{ data: profiles }, { data: hidden }] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, first_name, last_name, avatar, avatar_visible_to_network")
      .in("id", ids)
      .eq("is_active", true)
      .neq("is_demo", true)
      .neq("id", SYSTEM_USER_ID),
    supabaseAdmin.from("messaging_preferences").select("user_id").in("user_id", ids).eq("show_online", false),
  ]);

  const hiddenIds = new Set((hidden ?? []).map((h) => h.user_id as string));
  return (profiles ?? [])
    .filter((p) => !hiddenIds.has(p.id))
    .map((p) => ({
      id: p.id as string,
      label: shortMemberLabel(p.first_name, p.last_name),
      // Photo seulement si le membre l'a laissée visible par le réseau (même règle que le fil).
      avatar: sanitizeAuthorAvatar(p.avatar, p.avatar_visible_to_network),
    }));
}
