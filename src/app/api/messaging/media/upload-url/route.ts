import crypto from "crypto";
import { NextResponse } from "next/server";
import { getUploadUrl } from "@/lib/r2-avatars";
import {
  DIRECT_UPLOAD_TYPES,
  getChannelAccess,
  getMessagingActor,
  MAX_DOCUMENT_BYTES,
  MAX_VIDEO_BYTES,
} from "@/lib/messaging";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Délivre une URL signée pour envoyer une vidéo ou un document directement sur R2.
export async function POST(req: Request) {
  try {
    const actor = await getMessagingActor();
    if (!actor) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    if (!actor.isSuperAdmin) {
      return NextResponse.json({ error: "L'envoi de médias est réservé au super admin." }, { status: 403 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      channelId?: string;
      mime?: string;
      size?: number;
    };
    const channelId = String(body.channelId || "").trim();
    const mime = String(body.mime || "");
    const size = Number(body.size);
    const type = DIRECT_UPLOAD_TYPES[mime];

    if (!UUID_RE.test(channelId)) return NextResponse.json({ error: "Salon invalide" }, { status: 400 });
    if (!type) {
      return NextResponse.json(
        { error: "Format non pris en charge (MP4, MOV, WebM, PDF, Word, Excel, PowerPoint)." },
        { status: 400 },
      );
    }
    const max = type.kind === "video" ? MAX_VIDEO_BYTES : MAX_DOCUMENT_BYTES;
    if (!Number.isInteger(size) || size <= 0 || size > max) {
      return NextResponse.json(
        { error: `Le fichier ne doit pas dépasser ${Math.round(max / 1024 / 1024)} Mo.` },
        { status: 400 },
      );
    }

    const access = await getChannelAccess(actor, channelId);
    if (!access) return NextResponse.json({ error: "Accès refusé à ce salon" }, { status: 403 });

    const key = `messaging/${channelId}/${Date.now()}-${crypto.randomUUID()}.${type.ext}`;
    const uploadUrl = await getUploadUrl(key, mime, size);

    return NextResponse.json({ key, kind: type.kind, uploadUrl, url: `/api/messaging/media/${key}` });
  } catch (err) {
    console.error("[messaging/media/upload-url] POST error:", err);
    return NextResponse.json({ error: "Préparation de l'envoi impossible." }, { status: 500 });
  }
}
