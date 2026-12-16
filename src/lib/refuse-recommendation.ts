import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyRecoRefused } from "@/lib/notify-reco-refused";
import { REFUSAL_REASON_LIMIT } from "@/lib/constants";
import type { RecommendationStatus } from "@/lib/constants";

// Les routes vérifient la session ou le lien signé avant cet appel.
export async function refuseRecommendation(
  id: string, expectedStatus: RecommendationStatus, reason: unknown, professionalId?: string,
) {
  if (reason != null && (typeof reason !== "string" || reason.length > REFUSAL_REASON_LIMIT || reason.includes("\0"))) {
    return NextResponse.json({ error: `Motif invalide (${REFUSAL_REASON_LIMIT} caractères maximum).` }, { status: 400 });
  }
  const db = supabaseAdmin.schema("winelio");
  // Une seule transition peut gagner, même avec deux onglets ou une ancienne relance.
  let query = db.from("recommendations")
    .update({ status: "CANCELLED", rejection_reason: typeof reason === "string" ? reason.trim() || null : null })
    .eq("id", id).eq("status", expectedStatus);
  if (professionalId) query = query.eq("professional_id", professionalId);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) return NextResponse.json({ error: "Impossible d’enregistrer le refus." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Cette recommandation a déjà été traitée." }, { status: 409 });

  await db.from("recommendation_followups")
    .update({ status: "cancelled", cancel_reason: "reco_refused" })
    .eq("recommendation_id", id).eq("status", "pending");
  await notifyRecoRefused(id).catch(() => console.error("Échec de la notification de refus", id));
  return NextResponse.json({ ok: true, success: true });
}
