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

/** Statuts terminés : tout le reste compte comme « en cours ». */
const ENDED_RECO_STATUSES = "(COMPLETED,CANCELLED,REJECTED,EXPIRED,TRANSFERRED)";

export type ActiveRecommendation = {
  id: string;
  referrer: string;
  category: string | null;
  status: string;
  updatedAt: string;
};

function activeRecommendationsQuery<T extends string>(select: T, head = false) {
  return supabaseAdmin
    .from("recommendations_real")
    .select(select, head ? { count: "exact", head: true } : undefined)
    .not("status", "in", ENDED_RECO_STATUSES)
    .is("abandoned_by_pro_at", null);
}

export async function countActiveRecommendations(): Promise<number> {
  const { count } = await activeRecommendationsQuery("id", true);
  return count ?? 0;
}

/**
 * Recommandations en cours, version anonyme pour toute la communauté (RGPD) :
 * « Prénom N. » du recommandeur, métier du pro, étape. Jamais le prospect, le pro ni le montant.
 */
export async function getActiveRecommendations(): Promise<ActiveRecommendation[]> {
  const { data: recos } = await activeRecommendationsQuery("id, status, updated_at, created_at, referrer_id, professional_id")
    .order("updated_at", { ascending: false })
    .limit(50);
  const rows = (recos ?? []) as unknown as {
    id: string; status: string; updated_at: string | null; created_at: string;
    referrer_id: string; professional_id: string | null;
  }[];
  if (rows.length === 0) return [];

  const referrerIds = [...new Set(rows.map((r) => r.referrer_id))];
  const proIds = [...new Set(rows.map((r) => r.professional_id).filter(Boolean))] as string[];
  const [{ data: referrers }, { data: hidden }, { data: companies }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id, first_name, last_name").in("id", referrerIds),
    supabaseAdmin.from("messaging_preferences").select("user_id").in("user_id", referrerIds).eq("show_online", false),
    proIds.length > 0
      ? supabaseAdmin.from("companies").select("owner_id, category:categories(name)").in("owner_id", proIds)
      : Promise.resolve({ data: [] as { owner_id: string; category: unknown }[] }),
  ]);

  const hiddenIds = new Set((hidden ?? []).map((h) => h.user_id as string));
  const names = new Map((referrers ?? []).map((p) => [p.id as string, shortMemberLabel(p.first_name, p.last_name)]));
  const categories = new Map<string, string>();
  for (const c of companies ?? []) {
    const cat = Array.isArray(c.category) ? c.category[0] : c.category;
    const name = (cat as { name?: string } | null)?.name;
    if (name && !categories.has(c.owner_id as string)) categories.set(c.owner_id as string, name);
  }

  return rows.map((r) => ({
    id: r.id,
    // Mode invisible respecté : pas de nom si le membre masque sa présence.
    referrer: hiddenIds.has(r.referrer_id) ? "Un membre" : names.get(r.referrer_id) ?? "Un membre",
    category: r.professional_id ? categories.get(r.professional_id) ?? null : null,
    status: r.status,
    updatedAt: r.updated_at ?? r.created_at,
  }));
}
