-- CURSUS — Volet de référence : copie annotée d'un chapitre (04/12/2026)
-- ======================================================================
-- Le volet de référence affiche un chapitre à côté du texte en cours de travail ; l'auteur·ice y fait des
-- modifications SUIVIES (ajouts en rouge souligné, suppressions en rouge barré). Ce qui est enregistré ici est
-- une COPIE ANNOTÉE : le vrai chapitre (table noeuds) n'est jamais modifié par le volet.
-- Une ligne par (compte, chapitre). `html` = copie annotée ; `base_html` = texte du chapitre au moment où la
-- copie a été créée (sert à signaler que le chapitre a changé depuis).
-- Script idempotent. À EXÉCUTER par Joseph dans l'éditeur SQL de Supabase.
-- Tant qu'elle ne l'est pas, le volet fonctionne et enregistre sur cet appareil seulement.

CREATE TABLE IF NOT EXISTS revisions_reference (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  projet_id   UUID NOT NULL REFERENCES projets(id) ON DELETE CASCADE,
  noeud_id    UUID NOT NULL,
  html        TEXT NOT NULL DEFAULT '',
  base_html   TEXT NOT NULL DEFAULT '',
  cree_le     TIMESTAMPTZ DEFAULT NOW(),
  mis_a_jour  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, noeud_id)
);

CREATE INDEX IF NOT EXISTS idx_revisions_reference_projet ON revisions_reference(projet_id);

ALTER TABLE revisions_reference ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "revisions_reference_lecture" ON revisions_reference;
DROP POLICY IF EXISTS "revisions_reference_ecriture" ON revisions_reference;
DROP POLICY IF EXISTS "revisions_reference_maj" ON revisions_reference;
DROP POLICY IF EXISTS "revisions_reference_suppression" ON revisions_reference;

CREATE POLICY "revisions_reference_lecture" ON revisions_reference
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "revisions_reference_ecriture" ON revisions_reference
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "revisions_reference_maj" ON revisions_reference
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "revisions_reference_suppression" ON revisions_reference
  FOR DELETE USING (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'revisions_reference';
