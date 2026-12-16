import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/get-user";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { refuseRecommendation } from "@/lib/refuse-recommendation";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const { id } = await params;

  const { data: rec } = await supabaseAdmin
    .schema("winelio")
    .from("recommendations")
    .select("id, status, professional_id")
    .eq("id", id)
    .single();

  if (!rec) return NextResponse.json({ error: "Recommandation introuvable" }, { status: 404 });
  if (rec.professional_id !== user.id) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  if (rec.status !== "PENDING") return NextResponse.json({ error: "Cette recommandation ne peut plus être refusée" }, { status: 400 });

  // Les anciennes versions envoient une requête sans corps.
  const raw = await req.text();
  let reason: unknown;
  if (raw) {
    try {
      reason = JSON.parse(raw).reason;
    } catch {
      return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
    }
  }
  return refuseRecommendation(id, "PENDING", reason, user.id);
}
