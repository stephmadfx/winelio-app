import { queueEmail } from "@/lib/email-queue";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { he } from "@/lib/html-escape";
import { LOGO_IMG_HTML } from "@/lib/email-logo";
import { pickActiveCompany } from "@/lib/pick-active-company";
import { formatDisplayName } from "@/lib/utils";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://winelio.app").replace(/\/$/, "");

export async function notifyRecoRefused(recommendationId: string) {
  const { data: rec } = await supabaseAdmin
    .schema("winelio")
    .from("recommendations")
    .select(
      `id, rejection_reason,
       referrer:profiles!recommendations_referrer_id_fkey(first_name, last_name, email),
       professional:profiles!recommendations_professional_id_fkey(first_name, last_name, companies(name, deleted_at)),
       contact:contacts(first_name, last_name)`
    )
    .eq("id", recommendationId)
    .single();

  if (!rec) return;

  const normalize = <T,>(v: unknown): T | null =>
    Array.isArray(v) ? (v[0] ?? null) : (v as T | null);

  const referrer = normalize<{ first_name: string | null; last_name: string | null; email: string | null }>(rec.referrer);
  const pro = normalize<{ first_name: string | null; last_name: string | null; companies: unknown }>(rec.professional);
  const contact = normalize<{ first_name: string | null; last_name: string | null }>(rec.contact);

  if (!referrer?.email) return;

  const company = pickActiveCompany<{ name: string | null; deleted_at: string | null }>(pro?.companies);
  const proName = company?.name || formatDisplayName(pro?.first_name, pro?.last_name, "Le professionnel");
  const contactName = formatDisplayName(contact?.first_name, contact?.last_name, "votre contact");
  const referrerFirstName = referrer.first_name || "Bonjour";
  const newRecoUrl = `${SITE_URL}/recommendations/new`;

  const reason = rec.rejection_reason?.trim();
  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>Recommandation déclinée</title></head>
<body style="margin:0;padding:0;background:#F0F2F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F0F2F4;"><tr><td align="center" style="padding:40px 20px;">
    <table width="520" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;width:100%;">
      <tr><td style="background:linear-gradient(90deg,#FF6B35,#F7931E);height:4px;font-size:0;line-height:0;border-radius:4px 4px 0 0;">&nbsp;</td></tr>
      <tr><td style="background:#FFFFFF;padding:40px 48px 36px;border-radius:0 0 16px 16px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td align="center" style="padding-bottom:24px;border-bottom:1px solid #F0F2F4;">${LOGO_IMG_HTML}</td></tr>
          <tr><td style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td width="52" height="52" style="background:#F5F5F5;border-radius:13px;text-align:center;vertical-align:middle;font-size:28px;line-height:52px;">😔</td></tr></table></td></tr>
          <tr><td style="height:16px;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td align="center"><h1 style="margin:0;color:#2D3436;font-size:22px;font-weight:700;">Recommandation déclinée</h1></td></tr>
          <tr><td style="height:8px;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td align="center"><p style="margin:0;color:#636E72;font-size:15px;line-height:1.6;">Bonjour <strong style="color:#2D3436;">${he(referrerFirstName)}</strong>,</p></td></tr>
          <tr><td style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td align="center"><p style="margin:0;color:#636E72;font-size:15px;line-height:1.6;"><strong style="color:#2D3436;">${he(proName)}</strong> a décliné votre recommandation pour <strong style="color:#2D3436;">${he(contactName)}</strong>.</p></td></tr>
          <tr><td style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr>
          ${reason ? `<tr><td style="padding:0 0 20px;color:#2D3436;font-size:15px;line-height:1.6;overflow-wrap:anywhere;word-break:break-word;">
            <strong>Motif du refus</strong><br>${he(reason).replace(/\r\n?|\n/g, "<br>")}
          </td></tr>` : ""}
          <tr><td style="background:#FFF5F0;border-left:3px solid #FF6B35;padding:16px 20px;border-radius:4px;">
            <p style="margin:0;color:#636E72;font-size:14px;line-height:1.6;">Pas d'inquiétude — vous pouvez recommander un autre professionnel pour ce contact. Il suffit de créer une nouvelle recommandation en quelques clics.</p>
          </td></tr>
          <tr><td style="height:28px;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td><a href="${newRecoUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B35,#F7931E);color:#FFFFFF;text-decoration:none;padding:14px 32px;border-radius:10px;font-weight:600;font-size:15px;">Recommander un autre pro →</a></td></tr></table></td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:24px 0;"><p style="margin:0;color:#B2BAC0;font-size:12px;">© 2026 Winelio</p><p style="margin:4px 0 0;color:#FF6B35;font-size:12px;font-weight:600;">Recommandez. Gagnez.</p></td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  await queueEmail({
    to: referrer.email,
    subject: `${proName} a décliné votre recommandation`,
    html,
    dedupeKey: `reco-refused:${recommendationId}`,
    throwOnError: true,
  });
}
