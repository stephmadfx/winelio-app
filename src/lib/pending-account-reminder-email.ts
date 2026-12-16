const LOGO_URL = "https://pub-e56c979d6a904d1ea7337ebd66a974a5.r2.dev/winelio/logo-color.png";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[character] ?? character);
}

const CONTENT = [
  {
    subject: "Il vous reste une étape pour activer votre compte Winelio",
    heading: "Terminez votre inscription",
    accent: "Une fois votre compte activé, vous pourrez accéder à votre espace personnel.",
  },
  {
    subject: "Rappel : terminez votre inscription sur Winelio",
    heading: "Votre compte attend votre activation",
    accent: "Même si vous avez déjà ouvert un précédent e-mail, utilisez le bouton ci-dessus pour reprendre votre inscription.",
  },
  {
    subject: "Dernier rappel pour activer votre compte Winelio",
    heading: "Dernier rappel automatique",
    accent: "Vous ne recevrez plus de rappel automatique. Si ce lien expire, vous pourrez en demander un nouveau depuis la page de connexion.",
  },
] as const;

const STEPS = [
  "Créez votre mot de passe et saisissez-le une deuxième fois pour le confirmer.",
  "Lisez et acceptez les conditions générales d’utilisation (CGU) et la politique de confidentialité en cochant la case prévue.",
  "Cliquez sur « Activer mon compte ».",
];

export function buildPendingAccountReminderEmail(params: {
  reminderNumber: 1 | 2 | 3;
  emailConfirmed: boolean;
  firstName: string;
  sponsorName: string;
  confirmLink: string;
}) {
  const content = CONTENT[params.reminderNumber - 1];
  const name = params.firstName.trim();
  const greeting = name ? `Bonjour ${name},` : "Bonjour,";
  const subject = name && params.reminderNumber === 1
    ? `${name}, il vous reste une étape pour activer votre compte Winelio`
    : content.subject;
  const status = params.emailConfirmed
    ? "Votre adresse e-mail est bien confirmée, mais votre inscription n’est pas encore terminée."
    : "Votre inscription n’est pas encore terminée. Le bouton ci-dessous vous permettra de confirmer votre adresse e-mail et de poursuivre votre inscription.";
  const intro = `Pour rejoindre le réseau de ${params.sponsorName}, cliquez sur « Finaliser mon inscription », puis suivez ces trois étapes :`;
  const cta = "Finaliser mon inscription";
  const confirmLink = escapeHtml(params.confirmLink);
  const body = `${escapeHtml(greeting)}<br><br>${status}<br><br>${escapeHtml(intro)}
    <ol style="margin:12px 0 0;padding-left:22px;">${STEPS.map(step =>
      `<li style="margin-bottom:8px;">${step}</li>`
    ).join("")}</ol>`;

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#F0F2F4;font-family:Arial,sans-serif;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F0F2F4;"><tr><td align="center" style="padding:40px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;"><tr><td style="height:4px;font-size:0;line-height:0;background:linear-gradient(90deg,#FF6B35,#F7931E);border-radius:4px 4px 0 0;">&nbsp;</td></tr><tr><td style="background:#FFFFFF;border-radius:0 0 16px 16px;padding:32px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding-bottom:24px;border-bottom:1px solid #F0F2F4;"><img src="${LOGO_URL}" width="160" height="44" style="display:block;margin:0 auto;border:0;max-width:160px;" alt="Winelio"></td></tr><tr><td style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr><tr><td style="color:#2D3436;font-size:20px;font-weight:bold;text-align:center;line-height:1.4;">${content.heading}</td></tr><tr><td style="height:16px;font-size:0;line-height:0;">&nbsp;</td></tr><tr><td style="color:#636E72;font-size:14px;line-height:1.65;">${body}</td></tr><tr><td style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr><tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td><a href="${confirmLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#FF6B35,#F7931E);border-radius:12px;padding:14px 28px;color:#FFFFFF;font-size:15px;font-weight:bold;text-decoration:none;">${cta} →</a></td></tr></table></td></tr><tr><td style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr><tr><td style="background:#FFF5F0;border-left:3px solid #FF6B35;padding:12px;color:#636E72;font-size:12px;line-height:1.55;">${content.accent}</td></tr><tr><td style="height:16px;font-size:0;line-height:0;">&nbsp;</td></tr><tr><td style="color:#636E72;font-size:11px;line-height:1.5;word-break:break-all;">Si le bouton ne fonctionne pas : <a href="${confirmLink}" style="color:#FF6B35;">${confirmLink}</a></td></tr></table></td></tr><tr><td style="text-align:center;padding:24px 0 0;color:#B2BAC0;font-size:11px;line-height:1.6;">© 2026 Winelio<br><span style="color:#FF6B35;font-weight:bold;">Recommandez, gagnez</span></td></tr></table></td></tr></table></body></html>`;

  const text = [
    content.heading, greeting, status, intro,
    STEPS.map((step, index) => `${index + 1}. ${step}`).join("\n"),
    `${cta} : ${params.confirmLink}`, content.accent, "L’équipe Winelio",
  ].join("\n\n");
  return { subject, html, text };
}
