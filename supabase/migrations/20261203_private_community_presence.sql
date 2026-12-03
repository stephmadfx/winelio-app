-- Migration 20261203 : présence « en ligne » de la communauté, gérée côté serveur (plus de canal Realtime public)
-- - Les cookies de session sont httpOnly : le navigateur ne peut pas s'authentifier sur un canal Realtime privé.
--   La présence est donc un « dernier passage » écrit par l'API (appel de synthèse déjà émis toutes les 60 s).
-- - Table accessible au seul service_role (RLS activée, aucune policy) : jamais lisible depuis le navigateur.
-- - Option « Apparaître en ligne » (show_online), activée par défaut.

BEGIN;

ALTER TABLE winelio.messaging_preferences
  ADD COLUMN IF NOT EXISTS show_online boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS winelio.messaging_presence (
  user_id uuid PRIMARY KEY REFERENCES winelio.profiles(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messaging_presence_last_seen_idx
  ON winelio.messaging_presence (last_seen_at DESC);

ALTER TABLE winelio.messaging_presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON winelio.messaging_presence FROM PUBLIC, anon, authenticated;
GRANT ALL ON winelio.messaging_presence TO service_role;

-- Nettoyage du premier essai (canal Realtime privé, inutilisable avec des cookies httpOnly)
DROP POLICY IF EXISTS winelio_presence_select ON realtime.messages;
DROP POLICY IF EXISTS winelio_presence_insert ON realtime.messages;

NOTIFY pgrst, 'reload schema';

COMMIT;
