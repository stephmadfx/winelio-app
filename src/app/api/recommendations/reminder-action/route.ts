// Actions des liens du mail "reco sans mouvement". POST uniquement (jamais de mutation sur GET :
// les scanners de liens des messageries ouvrent les URL).
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyReminderToken } from "@/lib/pending-reminder";
import { refuseRecommendation } from "@/lib/refuse-recommendation";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const verified = verifyReminderToken(String(body.token ?? ""));
  if (!verified.ok) {
    return NextResponse.json({ error: "Lien invalide ou expiré" }, { status: 400 });
  }
  const action = body.action;
  if (action !== "cancel" && action !== "unsubscribe") {
    return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
  }

  const db = supabaseAdmin.schema("winelio");
  const { data: rec } = await db.from("recommendations").select("id, status, professional_id").eq("id", verified.rid).single();
  if (!rec) return NextResponse.json({ error: "Recommandation introuvable" }, { status: 404 });

  if (action === "unsubscribe") {
    const { error } = await db.from("profiles")
      .update({ reco_reminders_opt_out_at: new Date().toISOString() }).eq("id", rec.professional_id);
    if (error) return NextResponse.json({ error: "Impossible d'enregistrer votre choix" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // cancel : même effet que POST /api/recommendations/[id]/refuse, sans session.
  if (rec.status === "CANCELLED") return NextResponse.json({ ok: true, already: true });
  if (rec.status !== "PENDING") {
    return NextResponse.json({ error: "Cette recommandation ne peut plus être annulée." }, { status: 409 });
  }
  return refuseRecommendation(rec.id, "PENDING", body.reason, rec.professional_id);
}
