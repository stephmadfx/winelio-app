import { NextResponse } from "next/server";
import { getMessagingActor } from "@/lib/messaging";
import { getOnlineMembers } from "@/lib/messaging-presence";

/** Liste « Prénom N. » des membres en ligne — réservée aux membres éligibles connectés. */
export async function GET() {
  const actor = await getMessagingActor();
  if (!actor) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  if (!actor.eligible) return NextResponse.json({ error: "Accès non autorisé" }, { status: 403 });

  const members = (await getOnlineMembers())
    .map((m) => ({ ...m, isMe: m.id === actor.userId }))
    .sort((a, b) => Number(b.isMe) - Number(a.isMe) || a.label.localeCompare(b.label, "fr"));

  return NextResponse.json({ members });
}
