-- Conserver la trace des envois antérieurs pour éviter un deuxième accueil.
WITH previous AS (
  SELECT DISTINCT ON (p.id) p.id AS member_id, q.id AS mail_id
  FROM winelio.profiles p
  JOIN winelio.email_queue q ON q.to_email = p.email AND q.created_at >= p.created_at
  WHERE p.onboarding_status = 'pending_confirmation'
    AND q.subject LIKE 'Bienvenue sur Winelio,%' AND q.status = 'sent'
    AND q.dedupe_key IS NULL
    AND NOT EXISTS (SELECT 1 FROM winelio.email_queue e WHERE e.dedupe_key = 'welcome-' || p.id)
  ORDER BY p.id, q.created_at
)
UPDATE winelio.email_queue q SET dedupe_key = 'welcome-' || previous.member_id
FROM previous WHERE q.id = previous.mail_id;

-- Annuler les anciennes relances commerciales, sans toucher aux rappels
-- d’activation. Les clés libérées permettent de repartir à J+1 et J+3.
UPDATE winelio.email_queue q
SET status = 'failed', error = 'Annulé avant activation du compte',
    dedupe_key = 'superseded-' || q.dedupe_key
FROM winelio.profiles p
WHERE p.onboarding_status = 'pending_confirmation'
  AND q.status = 'pending' AND q.to_email = p.email
  AND q.dedupe_key IN ('cta-invite-' || p.id, 'cta-pro-' || p.id);
