import { NextResponse } from "next/server";
import { getMessagingActor } from "@/lib/messaging";
import { getActiveRecommendations } from "@/lib/messaging-presence";

/** Recommandations en cours (version anonyme) — réservée aux membres éligibles connectés. */
export async function GET() {
  const actor = await getMessagingActor();
  if (!actor) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  if (!actor.eligible) return NextResponse.json({ error: "Accès non autorisé" }, { status: 403 });

  return NextResponse.json({ recommendations: await getActiveRecommendations() });
}
