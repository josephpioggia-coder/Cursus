/**
 * CURSUS — Couche API Supabase
 *
 * Ce fichier centralise TOUS les appels à la base de données.
 * Aucun composant React n'appelle Supabase directement.
 * Avantage : si Supabase change, on ne touche qu'à ce fichier.
 *
 * Principe : chaque fonction retourne { data, error }
 * Les composants vérifient error avant d'utiliser data.
 *
 * Tables :
 *   projets         — métadonnées des projets
 *   noeuds          — arborescence (parties, chapitres, scènes)
 *   livres          — bibliothèque
 *   citations       — citations extraites des livres
 *   idees           — carnet d'idées
 *   memoire_narrative — mémoire structurée du projet (faits, décisions, arcs...)
 *   sessions        — historique des sessions d'écriture
 */

import { supabase } from "./supabase.js";
import { segmenterTexte } from "./segmenterCursAudit.js";

// ─── Utilitaire ────────────────────────────────────────────────────────────────

const userId = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id || null;
};

// 07/09/2026 — même email déjà utilisé pour gater l'accès à Administration
// (App.jsx, nav) : le propriétaire du projet n'a jamais à payer ses propres
// audits de test. Un seul endroit pour cette adresse serait plus propre,
// mais dupliquer une constante simple prend moins de risque, dans l'urgence,
// que d'introduire un nouvel import partagé entre api.js et App.jsx.
const EMAIL_PROPRIETAIRE = "joseph.pioggia@gmail.com";

// Accès gratuit au pré-audit, nommément (13/09/2026) — le pré-audit n'a
// pas encore de circuit Stripe (voir tarifCursAudit.js), donc un compte
// normal reste bloqué à "non_demande" sans aucun moyen de le débloquer.
// Demandé pour permettre à des comptes de démonstration/évaluation
// (testeurs, futur réviseur d'entreprise pour la valorisation de l'outil)
// d'aller au-delà du simple aperçu gratuit SANS ouvrir l'accès à tout le
// monde — chaque appel au pré-audit coûte réellement, contrairement à
// l'aperçu (un seul appel léger). Liste nommée plutôt qu'un interrupteur
// global, pour garder le coût borné et connu. Exporté (pas dupliqué comme
// EMAIL_PROPRIETAIRE) : cette liste est amenée à changer souvent, un seul
// endroit à tenir à jour réduit le risque de désynchronisation entre
// créer() ci-dessous et le bouton de déblocage dans CursAuditDetail.jsx.
export const EMAILS_ACCES_GRATUIT_PREAUDIT = new Set([
  "annielale@icloud.com",
]);
export function aAccèsGratuitPreaudit(email) {
  return !!email && EMAILS_ACCES_GRATUIT_PREAUDIT.has(email);
}

// ─── PROJETS ──────────────────────────────────────────────────────────────────

export const projetsAPI = {

  /** Récupère tous les projets de l'utilisateur connecté */
  async lister() {
    const { data, error } = await supabase
      .from("projets")
      .select("*")
      .order("date_creation", { ascending: false });
    return { data, error };
  },

  /** Crée un nouveau projet */
  async créer(projet) {
    const { data: { user: utilisateurCourant } } = await supabase.auth.getUser();
    const uid = utilisateurCourant?.id || null;

    // 07/09/2026 — CursEdit n'avait AUCUN contrôle de paiement à la création
    // d'un projet (constaté en répondant à une question de l'auteur du
    // projet sur CursAudit/CursEdit : quelqu'un avec accès à CursAudit
    // n'a pas nécessairement accès à CursEdit, et réciproquement — les deux
    // produits sont indépendants, jamais reliés automatiquement malgré le
    // texte marketing "Cursus Essentiel débloque CursAudit"). Même faille
    // que celle fermée pour CursAudit cette session (25/08 → 07/09) : un
    // utilisateur sans abonnement actif pouvait créer des projets
    // gratuitement, indéfiniment. Même exception propriétaire.
    if (utilisateurCourant?.email !== EMAIL_PROPRIETAIRE) {
      const { data: abonnement, error: erreurAbonnement } = await supabase
        .from("abonnements")
        .select("statut")
        .eq("user_id", uid)
        .eq("statut", "actif")
        .maybeSingle();
      if (erreurAbonnement) return { data: null, error: erreurAbonnement };
      if (!abonnement) return { data: null, error: { message: "Un abonnement CursEdit actif est nécessaire pour créer un projet." } };
    }

    const { data, error } = await supabase
      .from("projets")
      .insert([{
        user_id:       uid,
        titre:         projet.titre,
        genre:         projet.genre,
        statut:        projet.statut,
        couleur:       projet.couleur,
        objectif_mots: projet.objectifMots,
        description:   projet.description,
        date_creation: projet.dateCreation || new Date().toISOString().slice(0, 10),
      }])
      .select()
      .single();
    return { data, error };
  },

  /** Met à jour les métadonnées d'un projet */
  async màjMeta(projetId, champs) {
    const { data, error } = await supabase
      .from("projets")
      .update({
        titre:         champs.titre,
        genre:         champs.genre,
        statut:        champs.statut,
        couleur:       champs.couleur,
        objectif_mots: champs.objectifMots,
        description:   champs.description,
      })
      .eq("id", projetId)
      .select()
      .single();
    return { data, error };
  },

  /** Supprime un projet (et ses nœuds via CASCADE en base) */
  async supprimer(projetId) {
    const { error } = await supabase
      .from("projets")
      .delete()
      .eq("id", projetId);
    return { error };
  },
};

// ─── NŒUDS (structure du manuscrit) ──────────────────────────────────────────

export const nœudsAPI = {

  /** Récupère toute la structure d'un projet */
  async listerParProjet(projetId) {
    const { data, error } = await supabase
      .from("noeuds")
      .select("*")
      .eq("projet_id", projetId)
      .order("ordre", { ascending: true });
    return { data, error };
  },

  /** Crée un nœud */
  async créer(nœud, projetId) {
    const { data, error } = await supabase
      .from("noeuds")
      .insert([{
        projet_id: projetId,
        parent_id: nœud.parentId || null,
        type:      nœud.type,
        titre:     nœud.titre,
        ordre:     nœud.ordre || 0,
        texte:     nœud.texte || "",
        // Zone de visibilité — chantier 28/07/2026. La colonne a un DEFAULT
        // 'corps' en base, mais on l'envoie explicitement pour que le nœud
        // retourné par .select() la contienne toujours.
        zone:      nœud.zone || "corps",
      }])
      .select()
      .single();
    return { data, error };
  },

  /** Sauvegarde le texte HTML d'un nœud (éditeur) */
  async sauvegarderTexte(nœudId, texte) {
    // `.select("id")` : sans lui, une mise à jour qui ne touche AUCUNE ligne (droits, session expirée…) revient sans erreur — le texte était
    // alors « sauvegardé » à l'écran sans l'être (03/11/2026, une heure de travail perdue).
    const { data, error } = await supabase
      .from("noeuds")
      .update({ texte, mis_a_jour: new Date().toISOString() })
      .eq("id", nœudId)
      .select("id");
    if (!error && (!data || data.length === 0)) return { error: { message: "Aucune ligne modifiée : droits d'écriture ou session à renouveler" } };
    return { error };
  },

  /**
   * Sauvegarde le texte SEULEMENT si personne d'autre ne l'a modifié depuis la version connue (03/11/2026 : un appareil resté ouvert sur
   * l'ancien texte écrasait le travail fait ailleurs). Contrôle par `mis_a_jour` (« verrou optimiste »).
   * → { error } | { error: null, version } (enregistré) | { error: null, conflit: { texte, mis_a_jour } } (le compte contient un AUTRE texte, rien n'est écrit).
   * Un `mis_a_jour` qui a changé alors que le TEXTE du compte est resté celui qu'on connaît (renommage, autre colonne) n'est pas un conflit : un nouvel essai est fait.
   */
  async sauvegarderTexteControle(nœudId, texte, versionConnue, texteConnu) {
    const maintenant = new Date().toISOString();
    const essayer = (v) => {
      let q = supabase.from("noeuds").update({ texte, mis_a_jour: maintenant }).eq("id", nœudId);
      q = v === null ? q.is("mis_a_jour", null) : q.eq("mis_a_jour", v);
      return q.select("id, mis_a_jour");
    };
    let { data, error } = await essayer(versionConnue ?? null);
    if (error) return { error };
    if (data && data.length) return { error: null, version: data[0].mis_a_jour };
    const { data: actuel, error: e2 } = await supabase.from("noeuds").select("texte, mis_a_jour").eq("id", nœudId).maybeSingle();
    if (e2) return { error: e2 };
    if (!actuel) return { error: { message: "Chapitre introuvable : droits d'écriture, session à renouveler ou chapitre supprimé" } };
    if ((actuel.texte || "") === texte) return { error: null, version: actuel.mis_a_jour };
    if ((actuel.texte || "") === (texteConnu || "")) {
      ({ data, error } = await essayer(actuel.mis_a_jour ?? null));
      if (error) return { error };
      if (data && data.length) return { error: null, version: data[0].mis_a_jour };
      // Le texte du compte est celui qu'on connaît (personne d'autre ne l'a changé) mais la comparaison de version échoue encore (format de date…) :
      // écriture directe, sans risque d'écraser un autre texte.
      const { data: d3, error: e3 } = await supabase.from("noeuds").update({ texte, mis_a_jour: maintenant }).eq("id", nœudId).select("id, mis_a_jour");
      if (e3) return { error: e3 };
      if (d3 && d3.length) return { error: null, version: d3[0].mis_a_jour };
      return { error: { message: "Aucune ligne modifiée : droits d'écriture ou session à renouveler" } };
    }
    return { error: null, conflit: { texte: actuel.texte || "", mis_a_jour: actuel.mis_a_jour } };
  },

  /** Texte et version actuels d'un nœud (détection d'une modification venue d'un autre appareil). */
  async lireTexteEtVersion(nœudId) {
    const { data, error } = await supabase.from("noeuds").select("texte, mis_a_jour").eq("id", nœudId).maybeSingle();
    return { data, error };
  },

  /** Renomme un nœud */
  async renommer(nœudId, titre) {
    const { error } = await supabase
      .from("noeuds")
      .update({ titre })
      .eq("id", nœudId);
    return { error };
  },

  /** Change le type d'un nœud (partie / chapitre / scène) — ajouté 18/07/2026 */
  async changerType(nœudId, type) {
    const { error } = await supabase
      .from("noeuds")
      .update({ type })
      .eq("id", nœudId);
    return { error };
  },

  /** Change la zone de visibilité d'un nœud (corps / reserve / methodo /
   *  brouillon) — ajouté 28/07/2026, chantier "Zones de visibilité par nœud".
   *  La contrainte CHECK en base rejette toute autre valeur. */
  async changerZone(nœudId, zone) {
    const { error } = await supabase
      .from("noeuds")
      .update({ zone })
      .eq("id", nœudId);
    return { error };
  },

  /** Change le parent d'un nœud (promotion/rattachement) — ajouté 18/07/2026.
   *  nouveauParentId peut être null (le nœud devient une "partie" à la racine). */
  async changerParent(nœudId, nouveauParentId) {
    const { error } = await supabase
      .from("noeuds")
      .update({ parent_id: nouveauParentId })
      .eq("id", nœudId);
    return { error };
  },

  /** Supprime un nœud (et ses enfants via CASCADE) */
  async supprimer(nœudId) {
    const { error } = await supabase
      .from("noeuds")
      .delete()
      .eq("id", nœudId);
    return { error };
  },

  /** Met à jour l'ordre de plusieurs nœuds en une seule transaction */
  async réordonner(mises_à_jour) {
    const promises = mises_à_jour.map(({ id, ordre }) =>
      supabase.from("noeuds").update({ ordre }).eq("id", id)
    );
    const résultats = await Promise.all(promises);
    const erreur = résultats.find((r) => r.error)?.error || null;
    return { error: erreur };
  },
};

// ─── LIVRES ───────────────────────────────────────────────────────────────────

export const livresAPI = {

  /** Récupère tous les livres avec leurs citations */
  async lister() {
    const { data, error } = await supabase
      .from("livres")
      .select("*, citations(*)")
      .order("created_at", { ascending: false });
    return { data, error };
  },

  /** Crée un livre */
  async créer(livre) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("livres")
      .insert([{
        user_id:  uid,
        titre:    livre.titre,
        auteur:   livre.auteur,
        année:    livre.année,
        editeur:  livre.éditeur,
        ville:    livre.ville,
        genre:    livre.genre,
        statut:   livre.statut,
        note:     livre.note,
        tags:     livre.tags || [],
      }])
      .select()
      .single();
    return { data, error };
  },

  /** Met à jour un livre */
  async màj(livreId, champs) {
    const { data, error } = await supabase
      .from("livres")
      .update({
        titre:   champs.titre,
        auteur:  champs.auteur,
        année:   champs.année,
        editeur: champs.éditeur,
        ville:   champs.ville,
        genre:   champs.genre,
        statut:  champs.statut,
        note:    champs.note,
        tags:    champs.tags || [],
      })
      .eq("id", livreId)
      .select()
      .single();
    return { data, error };
  },

  /** Supprime un livre (et ses citations via CASCADE) */
  async supprimer(livreId) {
    const { error } = await supabase
      .from("livres")
      .delete()
      .eq("id", livreId);
    return { error };
  },
};

// ─── CITATIONS ────────────────────────────────────────────────────────────────

export const citationsAPI = {

  /** Ajoute une citation à un livre */
  async ajouter(citation, livreId) {
    const { data, error } = await supabase
      .from("citations")
      .insert([{
        livre_id:    livreId,
        projet_id:   citation.projetId || null,
        texte:       citation.texte,
        page:        citation.page || null,
        paragraphe:  citation.paragraphe || null,
        tags:        citation.tags || [],
        date_ajout:  citation.dateAjout || new Date().toISOString().slice(0, 10),
      }])
      .select()
      .single();
    return { data, error };
  },

  /** Supprime une citation */
  async supprimer(citationId) {
    const { error } = await supabase
      .from("citations")
      .delete()
      .eq("id", citationId);
    return { error };
  },

  /** Récupère toutes les citations liées à un projet */
  async parProjet(projetId) {
    const { data, error } = await supabase
      .from("citations")
      .select("*, livres(titre, auteur, année)")
      .eq("projet_id", projetId);
    return { data, error };
  },
};

// ─── IDÉES ────────────────────────────────────────────────────────────────────

export const idéesAPI = {

  async lister() {
    const { data, error } = await supabase
      .from("idees")
      .select("*")
      .order("date_ajout", { ascending: false });
    return { data, error };
  },

  async créer(idée) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("idees")
      .insert([{
        user_id:    uid,
        texte:      idée.texte,
        tags:       idée.tags || [],
        statut:     idée.statut || "nouvelle",
        projet_id:  idée.projetId || null,
        priorite:   idée.priorité || 2,
        date_ajout: new Date().toISOString(),
      }])
      .select()
      .single();
    return { data, error };
  },

  async màj(idéeId, champs) {
    const { data, error } = await supabase
      .from("idees")
      .update({
        texte:     champs.texte,
        tags:      champs.tags || [],
        statut:    champs.statut,
        projet_id: champs.projetId || null,
        priorite:  champs.priorité || 2,
      })
      .eq("id", idéeId)
      .select()
      .single();
    return { data, error };
  },

  async supprimer(idéeId) {
    const { error } = await supabase
      .from("idees")
      .delete()
      .eq("id", idéeId);
    return { error };
  },
};

// ─── MÉMOIRE NARRATIVE ────────────────────────────────────────────────────────

export const mémoireNarrativeAPI = {

  async parProjet(projetId) {
    const { data, error } = await supabase
      .from("memoire_narrative")
      .select("*")
      .eq("projet_id", projetId)
      .order("cree_le", { ascending: false });
    return { data, error };
  },

  async créer(mémoire) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("memoire_narrative")
      .insert([{
        user_id:          uid,
        projet_id:        mémoire.projetId,
        type:             mémoire.type,
        contenu:          mémoire.contenu,
        statut:           mémoire.statut || "proposee",
        portee:           mémoire.portée || {},
        source_type:      mémoire.sourceType || null,
        source_reference: mémoire.sourceRéférence || null,
      }])
      .select()
      .single();
    return { data, error };
  },

  async màjStatut(mémoireId, statut) {
    const { data, error } = await supabase
      .from("memoire_narrative")
      .update({ statut, mis_a_jour: new Date().toISOString() })
      .eq("id", mémoireId)
      .select()
      .single();
    return { data, error };
  },

  async remplacer(mémoireId, nouvelleMémoire) {
    const { data: remplaçante, error: erreurCréation } = await this.créer({
      ...nouvelleMémoire,
      statut: "validee",
    });
    if (erreurCréation) return { data: null, error: erreurCréation };
    const { error: erreurMàj } = await supabase
      .from("memoire_narrative")
      .update({ statut: "remplacee", remplace_id: remplaçante.id, mis_a_jour: new Date().toISOString() })
      .eq("id", mémoireId);
    return { data: remplaçante, error: erreurMàj };
  },
};

// ─── DIALOGUES CO-PILOTE (persistance des fils de discussion, réf.
// 60816-01, suite, 15/09/2026) ─────────────────────────────────────────
// Voir 2026-09-15-dialogues-copilote.sql — une ligne par (nœud, carte),
// `cléCarte` reprend exactement la clé déjà utilisée côté client pour
// indexer l'état `dialogues` de CopiloteIA.jsx ("suggestions:0",
// "blocage:0"...), aucune nouvelle convention. Demandé après un vrai
// test : les fils de discussion disparaissaient à chaque rechargement de
// page, n'existant qu'en mémoire du navigateur.
export const dialoguesCopiloteAPI = {

  /** Charge tous les fils de discussion d'un nœud, sous la même forme que
   *  l'état `dialogues` de CopiloteIA.jsx (objet indexé par cléCarte). */
  async parNœud(nœudId) {
    const { data, error } = await supabase
      .from("dialogues_copilote")
      .select("cle_carte, contexte_carte, messages")
      .eq("noeud_id", nœudId);
    if (error) return { data: null, error };
    const parClé = {};
    for (const ligne of data) {
      parClé[ligne.cle_carte] = {
        ouvert: false, // replié par défaut au chargement, pas de ré-ouverture forcée
        contexteCarte: ligne.contexte_carte,
        messages: ligne.messages || [],
        enCours: false,
        erreur: null,
      };
    }
    return { data: parClé, error: null };
  },

  /** Enregistre (crée ou met à jour) le fil de discussion d'UNE carte —
   *  upsert sur (noeud_id, cle_carte), pas de suivi de version fine :
   *  la dernière écriture gagne, comme pour l'état React qu'elle reflète. */
  async sauvegarder(nœudId, cléCarte, { contexteCarte, messages }) {
    const uid = await userId();
    const { error } = await supabase
      .from("dialogues_copilote")
      .upsert(
        [{
          user_id: uid,
          noeud_id: nœudId,
          cle_carte: cléCarte,
          contexte_carte: contexteCarte ?? null,
          messages: messages || [],
        }],
        { onConflict: "noeud_id,cle_carte" }
      );
    return { error };
  },
};

// ─── DIRECTIVE DU GUIDE DIRECTIF (25/10/2026) ───────────────────────────────
// Voir 2026-10-25-directives-copilote.sql — une directive par (compte, projet).
export const directivesCopiloteAPI = {

  async lire(projetId) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("directives_copilote")
      .select("texte")
      .eq("user_id", uid)
      .eq("projet_id", projetId)
      .maybeSingle();
    return { data: data?.texte ?? null, error };
  },

  async enregistrer(projetId, texte) {
    const uid = await userId();
    const { error } = await supabase
      .from("directives_copilote")
      .upsert([{ user_id: uid, projet_id: projetId, texte }], { onConflict: "user_id,projet_id" });
    return { error };
  },

  async supprimer(projetId) {
    const uid = await userId();
    const { error } = await supabase
      .from("directives_copilote")
      .delete()
      .eq("user_id", uid)
      .eq("projet_id", projetId);
    return { error };
  },
};

// ─── STYLES DU PROJET (28/10/2026) ──────────────────────────────────────────
// Voir 2026-10-28-styles-projet.sql et src/lib/stylesProjet.js — une ligne par (compte, projet),
// `styles` = propriétés MODIFIÉES seulement.
export const stylesProjetAPI = {

  async lire(projetId) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("styles_projet")
      .select("styles")
      .eq("user_id", uid)
      .eq("projet_id", projetId)
      .maybeSingle();
    return { data: data?.styles ?? null, error };
  },

  async enregistrer(projetId, styles) {
    const uid = await userId();
    const { error } = await supabase
      .from("styles_projet")
      .upsert([{ user_id: uid, projet_id: projetId, styles }], { onConflict: "user_id,projet_id" });
    return { error };
  },
};

// ─── COPIE ANNOTÉE D'UN CHAPITRE — volet de référence (04/12/2026, voir 2026-12-04-revisions-reference.sql) ─────
// Une ligne par (compte, chapitre) : { html (copie avec modifications suivies), base_html (texte du chapitre à la création) }.
// Le vrai chapitre n'est jamais modifié par ce volet. Table absente → erreur : le volet garde la copie de l'appareil.
export const revisionsReferenceAPI = {

  async lire(noeudId) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("revisions_reference")
      .select("html, base_html, mis_a_jour")
      .eq("user_id", uid)
      .eq("noeud_id", noeudId)
      .maybeSingle();
    return { data: data ?? null, error };
  },

  async enregistrer(projetId, noeudId, html, baseHtml) {
    const uid = await userId();
    const { error } = await supabase
      .from("revisions_reference")
      .upsert([{ user_id: uid, projet_id: projetId, noeud_id: noeudId, html, base_html: baseHtml, mis_a_jour: new Date().toISOString() }], { onConflict: "user_id,noeud_id" });
    return { error };
  },

  async supprimer(noeudId) {
    const uid = await userId();
    const { error } = await supabase.from("revisions_reference").delete().eq("user_id", uid).eq("noeud_id", noeudId);
    return { error };
  },
};

// ─── RÉGLAGE DE L'ASSISTANT IA (28/10/2026, voir 2026-10-28-preferences-ia.sql) ─────────
// Une ligne par compte : { profil, modele, effort, style, consigne }. `lire` renvoie null si rien n'est enregistré
// (l'application propose alors le réglage recommandé) ; table absente → erreur, l'application garde l'appareil.
export const preferencesIAAPI = {

  async lire() {
    const uid = await userId();
    if (!uid) return { data: null, error: new Error("Non connecté") };
    const { data, error } = await supabase
      .from("preferences_ia")
      .select("profil, modele, effort, style, consigne")
      .eq("user_id", uid)
      .maybeSingle();
    const ligne = Array.isArray(data) ? data[0] : data;
    return { data: ligne && typeof ligne === "object" && !Array.isArray(ligne) && ligne.modele ? ligne : null, error };
  },

  async enregistrer(reglage) {
    const uid = await userId();
    if (!uid) return { error: new Error("Non connecté") };
    const { error } = await supabase
      .from("preferences_ia")
      .upsert([{ user_id: uid, ...reglage, mis_a_jour: new Date().toISOString() }], { onConflict: "user_id" });
    return { error };
  },
};

// ─── ANALYSES CO-PILOTE (persistance des résultats d'analyse, réf.
// 60816-01, suite, 16/09/2026) ──────────────────────────────────────────
// Voir 2026-09-16-analyses-copilote.sql — suite directe de
// dialoguesCopiloteAPI ci-dessus : ici, c'est le RÉSULTAT d'analyse
// lui-même (données.suggestions/.personnages/.références/.cohérence/
// .vérification dans CopiloteIA.jsx) qui est persisté, pas seulement les
// fils de discussion qui en découlent.
export const analysesCopiloteAPI = {

  /** Charge toutes les analyses d'un nœud, sous la même forme que l'état
   *  `données` de CopiloteIA.jsx (objet indexé par nom d'onglet). */
  async parNœud(nœudId) {
    const { data, error } = await supabase
      .from("analyses_copilote")
      .select("onglet, resultat")
      .eq("noeud_id", nœudId);
    if (error) return { data: null, error };
    const parOnglet = {};
    for (const ligne of data) parOnglet[ligne.onglet] = ligne.resultat;
    return { data: parOnglet, error: null };
  },

  /** Enregistre (crée ou met à jour) le résultat d'UN onglet — upsert sur
   *  (noeud_id, onglet), même logique que dialoguesCopiloteAPI.sauvegarder. */
  async sauvegarder(nœudId, onglet, résultat) {
    const uid = await userId();
    const { error } = await supabase
      .from("analyses_copilote")
      .upsert(
        // mis_a_jour posé ici, pas par un trigger PL/pgSQL (voir
        // 2026-09-16-analyses-copilote.sql — le bloc `$$...$$` d'un
        // trigger a fait échouer le collage dans l'éditeur SQL du
        // Dashboard Supabase).
        [{ user_id: uid, noeud_id: nœudId, onglet, resultat: résultat ?? null, mis_a_jour: new Date().toISOString() }],
        { onConflict: "noeud_id,onglet" }
      );
    return { error };
  },
};

// ─── SESSIONS ─────────────────────────────────────────────────────────────────

export const sessionsAPI = {

  async lister() {
    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .order("date", { ascending: false })
      .limit(50);
    return { data, error };
  },

  async enregistrer(session) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("sessions")
      .insert([{
        user_id:       uid,
        projet_id:     session.projetId,
        projet_titre:  session.projetTitre,
        projet_couleur: session.projetCouleur,
        mots:          session.mots,
        duree:         session.durée,
        date:          session.date || new Date().toISOString().slice(0, 10),
      }])
      .select()
      .single();
    return { data, error };
  },
};

// ─── USAGE IA (60803-03) ──────────────────────────────────────────────────────
// Comptage réel de la consommation IA d'un compte, comparé au quota de
// tokens du palier actif (quotas_paliers) plus les crédits éventuellement
// achetés (credits_ia). `usage_ia` est alimentée par l'Edge Function
// claude-prox à chaque appel — jamais écrite depuis le client.

// 07/09/2026 — poids par modèle (référence 60816-01, suite) : préparation
// du choix de niveau Rapide/Standard/Approfondi/Maximal (CopiloteIA), pas
// encore câblé côté interface. `usage_ia.modele` existe déjà (claude-prox,
// ligne ~132) — jusqu'ici jamais lu par recupererConsommation(), qui
// sommait les tokens à plat quel que soit le modèle réellement appelé.
// Poids = coût $ moyen (entrée+sortie)/2 du modèle, rapporté à Sonnet 5
// (référence, poids 1) — tarifs vérifiés le 06-07/09/2026. Un modèle
// absent de la table (ou null) vaut 1 par défaut : ne change RIEN pour
// tout appel déjà en base avant ce correctif, tous passés par Sonnet 5.
const POIDS_PAR_MODELE = {
  // Modèles 5.5 proposés au client (28/10/2026) — valeurs de repli ; la table `modeles_ia` fait foi quand elle existe.
  "claude-haiku-5-5": 0.5,
  "claude-sonnet-5-5": 1,
  "claude-opus-5-5": 2.5,
  "claude-haiku-4-5": 0.5,
  "claude-sonnet-5": 1,
  "gpt-4o": 1,
  "gpt-5.6-sol": 2,
  "claude-opus-5": 2.5,
  "claude-fable-5-1": 5,
  "gpt-6-astra": 5,
};

// ─── ACCÈS CURSEDIT SELON L'ABONNEMENT (CGV art. 6, réf. 60816-01, suite,
// 16/09/2026) ────────────────────────────────────────────────────────────
// Décision explicite de l'auteur du projet : après annulation d'un
// abonnement, l'IA s'arrête immédiatement, mais les textes restent
// consultables (lecture seule) pendant 3 mois — pas de modification,
// import ni création sans réabonnement. Au-delà de 3 mois, plus d'accès
// du tout. Un compte n'ayant jamais souscrit n'a jamais eu accès non plus
// (écran de choix de palier, comportement déjà existant).
export const abonnementsAPI = {

  /** { peutÉcrire, peutLire, motif } pour le compte connecté.
   *
   *  ATTENTION — LIMITE ASSUMÉE : contrôle fait CÔTÉ CLIENT uniquement,
   *  comme le reste des tables CursEdit (écriture directe via RLS par
   *  propriété, voir le commentaire en tête de la section AUDITS plus
   *  haut). Aucune policy RLS ne bloque encore, côté base de données, un
   *  compte techniquement capable d'appeler le SDK directement malgré ce
   *  statut — seule l'interface le respecte pour l'instant. Même famille
   *  de risque que la faille de prix Stripe corrigée le 13/09/2026, pas
   *  encore traitée ici : modifier à l'aveugle les policies RLS
   *  existantes sur `noeuds`/`projets` (jamais vues dans ce dépôt,
   *  probablement posées directement depuis le Dashboard) risquerait de
   *  casser l'accès de tout le monde sans un moyen sûr de les relire
   *  d'abord. À durcir côté base de données avant un vrai lancement
   *  commercial.
   */
  async statutAccès() {
    const uid = await userId();
    if (!uid) return { data: { peutÉcrire: false, peutLire: false, motif: "non_connecté" }, error: null };

    // Vérifie d'abord l'EXISTENCE d'un abonnement actif, sans se fier au
    // plus récemment modifié : un compte peut avoir plusieurs lignes
    // "actif" en même temps (doublons de test, voir l'incident du
    // 16/09/2026 — 9 abonnements Stripe actifs en parallèle sur un seul
    // compte) — se fier au tri par updated_at aurait pu, par malchance,
    // faire passer un compte réellement actif pour annulé si une ligne
    // "annulé" plus ancienne avait été touchée plus récemment.
    const { data: actif, error: erreurActif } = await supabase
      .from("abonnements")
      .select("id")
      .eq("user_id", uid)
      .eq("statut", "actif")
      .limit(1)
      .maybeSingle();
    if (erreurActif) return { data: null, error: erreurActif };
    if (actif) return { data: { peutÉcrire: true, peutLire: true, motif: "actif" }, error: null };

    // PAUSE (17/11/2026) : abonnement en pause = lecture seule, jusqu'à la reprise (pas de limite de 3 mois, la pause a sa propre durée max).
    const { data: enPause } = await supabase.from("abonnements").select("id").eq("user_id", uid).eq("statut", "pause").limit(1).maybeSingle();
    if (enPause) return { data: { peutÉcrire: false, peutLire: true, motif: "en_pause" }, error: null };

    const { data: dernier, error: erreurDernier } = await supabase
      .from("abonnements")
      .select("updated_at")
      .eq("user_id", uid)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (erreurDernier) return { data: null, error: erreurDernier };
    if (!dernier) return { data: { peutÉcrire: false, peutLire: false, motif: "jamais_abonné" }, error: null };

    const TROIS_MOIS_MS = 90 * 24 * 60 * 60 * 1000;
    const depuisAnnulation = Date.now() - new Date(dernier.updated_at).getTime();
    if (depuisAnnulation <= TROIS_MOIS_MS) {
      return { data: { peutÉcrire: false, peutLire: true, motif: "annulé_recent" }, error: null };
    }
    return { data: { peutÉcrire: false, peutLire: false, motif: "annulé_ancien" }, error: null };
  },
};

export const usageIAAPI = {

  // Retourne { palier, quotaMensuel, credits, consomme, disponible, pourcentage }
  // pour le mois en cours (calendaire, du 1er du mois à aujourd'hui).
  async recupererConsommation() {
    const uid = await userId();
    if (!uid) return { data: null, error: new Error("Non connecté") };

    const { data: abonnement, error: erreurAbonnement } = await supabase
      .from("abonnements")
      .select("palier")
      .eq("user_id", uid)
      .eq("statut", "actif")
      .maybeSingle();
    if (erreurAbonnement) return { data: null, error: erreurAbonnement };
    if (!abonnement) return { data: null, error: new Error("Aucun abonnement actif") };

    const { data: quota, error: erreurQuota } = await supabase
      .from("quotas_paliers")
      .select("tokens_mensuels")
      .eq("palier", abonnement.palier)
      .maybeSingle();
    if (erreurQuota) return { data: null, error: erreurQuota };

    const débutMois = new Date();
    débutMois.setDate(1);
    débutMois.setHours(0, 0, 0, 0);

    const { data: lignesUsage, error: erreurUsage } = await supabase
      .from("usage_ia")
      .select("tokens_entree, tokens_sortie, modele")
      .eq("user_id", uid)
      .gte("created_at", débutMois.toISOString());
    if (erreurUsage) return { data: null, error: erreurUsage };

    // Poids lus dans le registre des modèles (même source que le verdict serveur de claude-prox) ; repli sur la table ci-dessus.
    const poidsTable = { ...POIDS_PAR_MODELE };
    try {
      const { data: lignesModeles } = await supabase.from("modeles_ia").select("id, poids");
      (lignesModeles || []).forEach((m) => { if (Number(m.poids) > 0) poidsTable[m.id] = Number(m.poids); });
    } catch { /* table absente : valeurs de repli */ }

    // Arrondi au final seulement (pas ligne par ligne) : des poids comme
    // 0,5 ou 2,5 produiraient sinon un total "tokens" à virgule, sans sens
    // pour l'affichage (CompteurUsageIA formate en tokens entiers).
    const consomme = Math.round((lignesUsage || []).reduce((total, ligne) => {
      const poids = poidsTable[ligne.modele] ?? 1;
      return total + ((ligne.tokens_entree || 0) + (ligne.tokens_sortie || 0)) * poids;
    }, 0));

    const { data: lignesCredits, error: erreurCredits } = await supabase
      .from("credits_ia")
      .select("tokens_offerts")
      .eq("user_id", uid);
    if (erreurCredits) return { data: null, error: erreurCredits };

    const credits = (lignesCredits || []).reduce((total, l) => total + (l.tokens_offerts || 0), 0);

    const quotaMensuel = quota?.tokens_mensuels || 0;
    const totalDisponibleAvantConso = quotaMensuel + credits;
    const disponible = Math.max(0, totalDisponibleAvantConso - consomme);
    const pourcentage = totalDisponibleAvantConso > 0
      ? Math.min(100, Math.round((consomme / totalDisponibleAvantConso) * 100))
      : 0;

    return {
      data: { palier: abonnement.palier, quotaMensuel, credits, consomme, disponible, pourcentage },
      error: null,
    };
  },
};

// ─── PROFIL AUTEUR (référence 60816-01, suite, 28/08/2026) ──────────────────
// Une ligne par utilisateur (table profils_auteur), pas par audit/projet —
// rempli une fois, réutilisé partout (CursAudit aujourd'hui, CursEdit à
// suivre). Voir ProfilAuteur.jsx et 2026-08-28-profil-auteur.sql.

export const profilAuteurAPI = {
  /** Récupère le profil de l'utilisateur connecté, ou null s'il n'en a jamais rempli. */
  async récupérer() {
    const uid = await userId();
    if (!uid) return { data: null, error: { message: "Non connecté." } };
    const { data, error } = await supabase
      .from("profils_auteur")
      .select("*")
      .eq("user_id", uid)
      .maybeSingle();
    return { data, error };
  },

  /** Crée ou met à jour le profil de l'utilisateur connecté (upsert sur user_id, clé primaire). */
  async enregistrer(champs) {
    const uid = await userId();
    if (!uid) return { data: null, error: { message: "Non connecté." } };
    const { data, error } = await supabase
      .from("profils_auteur")
      .upsert([{
        user_id:           uid,
        profession:        champs.profession || null,
        identite_genre:    champs.identiteGenre || null,
        tranche_age:       champs.trancheAge || null,
        niveau_etudes:     champs.niveauEtudes || null,
        matieres_etudiees: champs.matieresEtudiees || null,
        texte_source_brut: champs.texteSourceBrut || null,
        resume_parcours:   champs.resumeParcours || null,
        mis_a_jour_le:     new Date().toISOString(),
      }])
      .select()
      .single();
    return { data, error };
  },
};

// ─── AUDITS (CursAudit) — référence 60816-01 ────────────────────────────────
// Écriture directe via RLS (auth.uid() = user_id) : pas besoin d'Edge Function
// pour la simple création, contrairement à l'analyse elle-même qui appelle
// des IA externes côté serveur (analyser-unite-cursaudit, orchestrer-audit-cursaudit).

export const auditsAPI = {

  /**
   * Crée un audit (statut "brouillon" — le paiement Stripe pour CursAudit
   * n'existe pas encore, voir docs/cursaudit-tarification.md) et ses unités
   * dans audit_sections, à partir d'unités DÉJÀ segmentées (peu importe la
   * source : texte collé via segmenterTexte(), ou .docx via
   * extraireParagraphesDocx() — voir src/lib/segmenterCursAudit.js).
   */
  async créer({
    titre, unités,
    // Images Word associées à chaque unité (17/10/2026, point 2 de l'audit
    // de préparation à la commercialisation — voir segmenterCursAudit.js)
    // — tableau PARALLÈLE à `unités`, [] ou absent pour un audit sans
    // image (texte collé, ou .docx créé avant ce correctif).
    images = null,
    palierDimensions, nombreDimensions, modeIA, typeRapport, nombrePages, prixTTC, projetId = null,
    // Questionnaire de qualification (référence 60816-01, suite, 22/08/2026)
    // — voir questionnaire-cursaudit-v1-specification.md et
    // CursAuditQuestionnaire.jsx. Optionnels : un appel existant sans ces
    // champs (aucun ne l'était avant ce jour) continue de fonctionner.
    typeDocument = null, statutTexte = null, finaliteAudit = null, questionLibre = null,
    degreIntervention = null, contraintesAcademiques = null, relationIA = null,
    // Contrat d'intention (réf. 60816-01, suite, 28/08/2026) — voir
    // docs/PAQUET-DE-REPRISE-2026-08-27.md, [CHANTIER-CONTRAT-INTENTION].
    // Objet libre { ouEnEtesVous, natureProjet: {famille, sousCategorie,
    // autre}, objectifs, destinataires, attentesCursus, criteresReussite,
    // ceQueVousEsperezDecouvrir } — voir CursAuditQuestionnaire.jsx.
    // Optionnel : null pour tout audit créé avant ce jour ou sans ce bloc
    // rempli.
    contratIntention = null,
    // Chapitres détectés à l'import .docx (réf. 60816-01, suite, 24/08/2026)
    // — voir extraireParagraphesDocxAvecChapitres() dans
    // segmenterCursAudit.js. null si texte collé ou aucune structure
    // détectée : le pré-audit enrichi chapitre par chapitre n'est alors
    // simplement pas proposé pour cet audit (voir CursAuditDetail.jsx).
    chapitresDétectés = null,
    // Consentement à la supervision (réf. 60816-01, suite, 07/09/2026) —
    // voir 2026-09-07-consentement-supervision-cursaudit.sql et le bloc
    // dédié dans CursAudit.jsx, juste avant le bouton "Créer l'audit".
    // Recueilli à CHAQUE audit (pas une case cochée une fois pour tout le
    // compte) : chaque projet transmis a sa propre trace. Le contrôle
    // réel vit ici, pas seulement côté UI — un appel qui l'omettrait
    // (script, appel direct) échoue au lieu de créer un audit sans trace
    // de consentement.
    consentementSupervision = false,
  }) {
    if (!unités || unités.length === 0) return { data: null, error: { message: "Aucune unité détectée." } };
    if (!consentementSupervision) return { data: null, error: { message: "Le consentement à la supervision est requis avant de créer un audit." } };

    const { data: { user: utilisateurCourant } } = await supabase.auth.getUser();
    const uid = utilisateurCourant?.id || null;
    const estProprietaire = utilisateurCourant?.email === EMAIL_PROPRIETAIRE;
    const accèsGratuitPreaudit = estProprietaire || aAccèsGratuitPreaudit(utilisateurCourant?.email);

    const { data: audit, error: erreurAudit } = await supabase
      .from("audits")
      .insert([{
        user_id:           uid,
        projet_id:         projetId,
        titre,
        palier_dimensions: palierDimensions,
        nombre_dimensions: nombreDimensions,
        mode_ia:           modeIA,
        type_rapport:      typeRapport,
        nombre_pages:      nombrePages,
        prix_ttc:          prixTTC,
        // 07/09/2026 — retiré le contournement temporaire du 25/08/2026
        // (statut/preaudit_statut forcés à "paye" dès la création) : un
        // vrai flux Stripe existe désormais pour l'audit détaillé (voir
        // creer-session-checkout + stripe-webhook, référence 60816-01,
        // suite). Retour au comportement normal : brouillon jusqu'au
        // paiement réel, confirmé par stripe-webhook sur
        // checkout.session.completed. Le pré-audit (preaudit_statut) reste
        // un produit séparé, non traité par ce chantier ni payable via
        // Stripe pour l'instant — "non_demande" par défaut.
        // Exception : le propriétaire du projet (même adresse que le
        // gardien "Administration" dans App.jsx) n'a jamais à payer ses
        // propres audits de test — CORRECTIF 12/09/2026 : cette exception
        // s'appliquait déjà à `statut` (l'audit détaillé) mais avait été
        // perdue pour `preaudit_statut` en retirant le contournement du
        // 25/08 ci-dessus, obligeant même le propriétaire à un flip SQL
        // manuel pour débloquer son propre pré-audit de test — signalé par
        // l'auteur du projet ("il y a peu les préaudits existaient").
        statut:            estProprietaire ? "paye" : "brouillon",
        preaudit_statut:   accèsGratuitPreaudit ? "paye" : "non_demande",
        type_document:           typeDocument,
        statut_texte:            statutTexte,
        finalite_audit:          finaliteAudit,
        question_libre:          questionLibre,
        degre_intervention:      degreIntervention,
        contraintes_academiques: contraintesAcademiques,
        relation_ia:             relationIA,
        contrat_intention:       contratIntention,
        chapitres_detectes:      chapitresDétectés,
        consentement_supervision:    true,
        consentement_supervision_le: new Date().toISOString(),
      }])
      .select()
      .single();
    if (erreurAudit) return { data: null, error: erreurAudit };

    // chapitre_index : pour chaque unité, l'index (dans chapitresDétectés)
    // du chapitre auquel elle appartient — null si elle précède le premier
    // titre détecté (texte avant tout chapitre) ou si aucune structure
    // n'a été détectée pour cet audit.
    const chapitreIndexParUnité = (i) => {
      if (!chapitresDétectés) return null;
      for (let c = 0; c < chapitresDétectés.length; c++) {
        const { indexPremièreUnité, nombreUnités } = chapitresDétectés[c];
        if (i >= indexPremièreUnité && i < indexPremièreUnité + nombreUnités) return c;
      }
      return null;
    };

    const lignes = unités.map((texteSource, i) => ({
      audit_id: audit.id, ordre: i + 1, texte_source: texteSource,
      chapitre_index: chapitreIndexParUnité(i),
      images: images?.[i]?.length ? images[i] : null,
    }));
    const { error: erreurSections } = await supabase.from("audit_sections").insert(lignes);
    if (erreurSections) return { data: null, error: erreurSections };

    return { data: { audit, nombreUnités: unités.length }, error: null };
  },

  /** Variante pratique de créer() : segmente un texte déjà en clair (collé) avant de créer. */
  async créerDepuisTexte({ titre, texte, ...reste }) {
    const unités = segmenterTexte(texte);
    return auditsAPI.créer({ titre, unités, ...reste });
  },

  /** Récupère tous les audits de l'utilisateur connecté */
  async lister() {
    const { data, error } = await supabase
      .from("audits")
      .select("*")
      .order("cree_le", { ascending: false });
    return { data, error };
  },

  /**
   * Liste les contrats d'intention déjà remplis sur d'anciens audits de
   * l'utilisateur (réf. 60816-01, suite, 28/08/2026) — pour le sélecteur
   * "Réutiliser les réponses d'un audit précédent" du questionnaire.
   * Évite d'avoir à repasser les mêmes questions à chaque nouvel audit.
   */
  async listerContratsIntention() {
    const { data, error } = await supabase
      .from("audits")
      .select("id, titre, contrat_intention, cree_le")
      .not("contrat_intention", "is", null)
      .order("cree_le", { ascending: false });
    return { data, error };
  },

  /**
   * Supprime définitivement un audit et ses unités (référence 60816-01,
   * suite, 28/08/2026 — n'existait pas jusqu'ici, aucun moyen de nettoyer
   * un audit de test ou un doublon). Supprime d'abord `audit_sections`
   * (contrainte de clé étrangère), puis la ligne `audits` elle-même.
   * RLS impose déjà que seul le propriétaire peut supprimer sa propre
   * ligne ; on filtre aussi sur `user_id` ici pour ne jamais dépendre
   * silencieusement que de la politique RLS.
   */
  async supprimer(auditId) {
    const uid = await userId();
    const { error: erreurSections } = await supabase.from("audit_sections").delete().eq("audit_id", auditId);
    if (erreurSections) return { error: erreurSections };
    const { error } = await supabase.from("audits").delete().eq("id", auditId).eq("user_id", uid);
    return { error };
  },

  /** Récupère un audit et ses unités (avec leurs résultats s'ils existent) */
  async récupérerAvecSections(auditId) {
    const { data: audit, error: erreurAudit } = await supabase
      .from("audits")
      .select("*")
      .eq("id", auditId)
      .single();
    if (erreurAudit) return { data: null, error: erreurAudit };

    // CORRECTIF 26/08/2026 — bug réel trouvé sur "À cœur retrouvé" (1442
    // unités affichées comme "1000 unités" partout dans l'écran de détail) :
    // Supabase/PostgREST plafonne une lecture à 1000 lignes sans pagination
    // explicite, sans erreur — juste moins de lignes que la vraie table.
    // Lecture par lots de 1000 via .range() jusqu'à épuisement.
    const TAILLE_PAGE = 1000;
    const sections = [];
    for (let page = 0; ; page++) {
      const { data: lot, error: erreurSections } = await supabase
        .from("audit_sections")
        .select("*")
        .eq("audit_id", auditId)
        .order("ordre", { ascending: true })
        .range(page * TAILLE_PAGE, page * TAILLE_PAGE + TAILLE_PAGE - 1);
      if (erreurSections) return { data: null, error: erreurSections };
      if (!lot || lot.length === 0) break;
      sections.push(...lot);
      if (lot.length < TAILLE_PAGE) break;
    }

    return { data: { audit, sections }, error: null };
  },

  /** Réinitialise les RÉSULTATS d'un audit pour repartir de zéro (réf.
   *  60816-01, suite, 12/09/2026) — jamais le texte importé ni le
   *  questionnaire, qui restent inchangés. Demandé après l'ajout du
   *  contexte de voisinage dans analyser-unite-cursaudit (voir son
   *  index.ts) : les unités déjà analysées avant ce correctif restent
   *  fausses tant qu'elles n'ont pas été relancées. Réservé au propriétaire
   *  du projet côté écran (voir estProprietaire dans CursAuditDetail.jsx).
   *
   *  CORRECTIF 12/09/2026 (même jour) — bug réel signalé : `statut` et
   *  `preaudit_statut` n'étaient PAS remis à "paye" ici, sur l'hypothèse
   *  fausse qu'ils l'étaient "déjà" pour le propriétaire. Vrai seulement à
   *  LA CRÉATION de l'audit — un audit dont le pré-audit avait déjà tourné
   *  une fois se retrouvait avec preaudit_statut toujours sur "termine"
   *  alors que preaudit_resultat venait d'être vidé : ni rapport affiché
   *  (résultat null), ni bouton "Lancer le pré-audit" (qui n'apparaît que
   *  sur "paye", pas "termine") — un audit bloqué dans un état mort. Les
   *  deux statuts sont maintenant explicitement remis à "paye" ici. */
  async réinitialiserTest(auditId) {
    const { error: erreurSections } = await supabase
      .from("audit_sections")
      .update({ resultat_analyse: null })
      .eq("audit_id", auditId);
    if (erreurSections) return { error: erreurSections };

    const { error } = await supabase
      .from("audits")
      .update({
        statut:                   "paye",
        apercu_statut:            "non_demande",
        apercu_resultat:          null,
        preaudit_statut:          "paye",
        preaudit_resultat:        null,
        preaudit_brouillon:       null,
        preaudit_critique_gpt:    null,
        preaudit_chapitres_resultats: null,
        fiche_action_statut:      "non_demande",
        fiche_action_resultat:    null,
        synthese_audit_statut:    "non_demande",
        synthese_audit_resultat:  null,
        ia_echecs_consecutifs:    0,
        ia_dernier_echec_le:      null,
      })
      .eq("id", auditId);
    return { error };
  },

  /** Réinitialise UNIQUEMENT l'audit détaillé (réf. 60816-01, suite,
   *  12/09/2026) — demandé juste après réinitialiserTest() ci-dessus,
   *  signalé comme "stupide" à raison : reconstruire un pré-audit de 37
   *  pages pour devoir le réeffacer chaque fois qu'on veut retester
   *  uniquement l'audit détaillé n'a aucun sens. Ne touche ni les champs
   *  aperçu / pré-audit / fiche d'action (laissés intacts), ni le
   *  découpage en chapitres du livre (chapitres_detectes et
   *  chapitres_confirmes, qui ne changent pas). */
  async réinitialiserAuditDetailleSeul(auditId) {
    const { error: erreurSections } = await supabase
      .from("audit_sections")
      .update({ resultat_analyse: null })
      .eq("audit_id", auditId);
    if (erreurSections) return { error: erreurSections };

    const { error } = await supabase
      .from("audits")
      .update({
        statut:                  "paye",
        synthese_audit_statut:   "non_demande",
        synthese_audit_resultat: null,
        ia_echecs_consecutifs:   0,
        ia_dernier_echec_le:     null,
      })
      .eq("id", auditId);
    return { error };
  },

  /** Relance UNIQUEMENT les unités en échec de l'audit détaillé (réf.
   *  60816-01, suite, 12/09/2026) — besoin réel constaté en usage : une
   *  coupure de solde Anthropic en cours d'audit a fait échouer une série
   *  d'unités d'un coup (le solde était passé négatif, rechargement
   *  automatique désactivé). orchestrer-audit-cursaudit ne retente JAMAIS
   *  automatiquement une unité déjà marquée en échec (voir son commentaire
   *  "GESTION D'ÉCHEC PAR UNITÉ" — comportement volontaire pour ne pas
   *  boucler indéfiniment sur un vrai problème de fond), donc sans ceci,
   *  ces unités resteraient bloquées en échec pour toujours. Ne touche
   *  QUE les sections dont resultat_analyse contient une clé "erreur" —
   *  toutes les unités déjà correctement analysées restent intactes,
   *  aucune repasse ni recoût sur elles. Une fois appelé, "Continuer
   *  l'analyse" reprend normalement (l'orchestrateur sélectionne toute
   *  section à resultat_analyse = null, échecs tout juste réinitialisés
   *  inclus, mélangés aux unités jamais encore traitées). */
  async relancerÉchecsAuditDetaille(auditId) {
    const { error } = await supabase
      .from("audit_sections")
      .update({ resultat_analyse: null })
      .eq("audit_id", auditId)
      .not("resultat_analyse->>erreur", "is", null);
    return { error };
  },

  /** Débloque le pré-audit d'un audit SANS passer par du SQL manuel (réf.
   *  60816-01, suite, 12/09/2026) — réservé au propriétaire du projet côté
   *  écran (voir estProprietaire dans CursAuditDetail.jsx) : l'exception
   *  "le propriétaire ne paie jamais ses propres audits de test" existait
   *  déjà pour `statut` (audit détaillé) et pour `preaudit_statut` à la
   *  création (créer() ci-dessus, corrigé le même jour) — celle-ci couvre
   *  les audits créés AVANT ce correctif, restés bloqués sur "non_demande"
   *  malgré l'exception. Pas de vérification d'email ici : RLS limite déjà
   *  la mise à jour à la ligne du propriétaire de CET audit (même modèle de
   *  confiance que confirmerChapitres() juste en dessous) — le vrai garde-
   *  fou est l'écran, qui n'affiche ce bouton qu'au propriétaire du projet. */
  async débloquerPreauditTest(auditId) {
    const { error } = await supabase
      .from("audits")
      .update({ preaudit_statut: "paye" })
      .eq("id", auditId);
    return { error };
  },

  /** Relie un audit à un projet CursEdit (réf. 60816-01, suite, 12/09/2026)
   *  — pont bidirectionnel prévu dès le schéma d'origine (audits.projet_id,
   *  voir 2026-08-15-cursaudit-schema.sql) mais jamais câblé jusqu'ici.
   *  Demandé par l'auteur du projet : les rapports d'audit doivent pouvoir
   *  être repris et modifiés comme un chapitre normal dans CursEdit, pas
   *  rester un résultat figé — voir CursAuditDetail.jsx, envoyerVersCursEdit. */
  async lierProjet(auditId, projetId) {
    const { error } = await supabase
      .from("audits")
      .update({ projet_id: projetId })
      .eq("id", auditId);
    return { error };
  },

  /** Confirmation du découpage en chapitres détecté à l'import (réf.
   *  60816-01, suite, 24/08/2026) — déverrouille le pré-audit enrichi. Voir
   *  audits.chapitres_detectes / chapitres_confirmes et ApercuGlobal dans
   *  CursAuditDetail.jsx. */
  async confirmerChapitres(auditId) {
    const { error } = await supabase
      .from("audits")
      .update({ chapitres_confirmes: true })
      .eq("id", auditId);
    return { error };
  },

  /**
   * Remplace le contenu d'un audit par un fichier .docx corrigé (réf.
   * 60816-01, suite, 26/08/2026) — signalé par l'auteur du projet : un
   * titre de chapitre coupé en deux à la détection n'avait aucun moyen
   * d'être corrigé sans repartir de zéro (recréer tout l'audit). Réservé
   * à AVANT confirmation (chapitres_confirmes = false) : une fois
   * confirmé, le pré-audit peut déjà être en cours ou terminé sur
   * l'ancien contenu, remplacer les unités sous ses pieds serait
   * incohérent — dans ce cas, créer un nouvel audit reste la bonne voie.
   *
   * Supprime les anciennes audit_sections (avec leurs éventuels résultats
   * d'audit détaillé déjà calculés — sur l'ancien texte, donc plus
   * valables) et les remplace par les nouvelles. Réinitialise aussi
   * l'aperçu et le pré-audit s'ils avaient déjà tourné, puisqu'ils
   * portaient sur l'ancien texte.
   *
   * Ne recalcule PAS le prix (nombre_pages/prix_ttc restent ceux de la
   * création) — limite assumée : un fichier corrigé change rarement
   * significativement le nombre d'unités, et recalculer exigerait de
   * transmettre les règles de tarification jusqu'ici. À corriger si
   * l'écart s'avère réellement gênant en usage.
   */
  async remplacerContenu(auditId, { unités, images = null, chapitresDétectés, prixTTC = null, nombrePages = null, depuisProjet = false }) {
    if (!unités || unités.length === 0) return { error: { message: "Aucune unité détectée." } };

    const { data: audit, error: erreurLecture } = await supabase
      .from("audits")
      .select("id, chapitres_confirmes, statut")
      .eq("id", auditId)
      .maybeSingle();
    if (erreurLecture) return { error: erreurLecture };
    if (!audit) return { error: { message: "Audit introuvable." } };
    if (audit.chapitres_confirmes) {
      return { error: { message: "Le découpage est déjà confirmé — créez un nouvel audit plutôt que de remplacer celui-ci." } };
    }

    // Mise à jour depuis le livre CursEdit (06/12/2026, « mise à jour gratuite pour l'instant ») : tant que l'audit n'est PAS payé, le prix est
    // recalculé côté serveur au paiement (creer-session-checkout, d'après les audit_sections), donc rien à protéger. Un audit déjà PAYÉ ne peut
    // pas grandir de plus de 10 % : sinon on paierait un tiers du livre puis on remplacerait par le livre entier (le compte propriétaire est exempté).
    if (depuisProjet && audit.statut === "paye") {
      const { data: { user: courant } } = await supabase.auth.getUser();
      if (courant?.email !== EMAIL_PROPRIETAIRE) {
        const { count } = await supabase.from("audit_sections").select("*", { count: "exact", head: true }).eq("audit_id", auditId);
        if (count && unités.length > Math.ceil(count * 1.1)) {
          return { error: { message: `Cet audit est déjà payé pour ${count} unités ; le livre en compte maintenant ${unités.length}. Créez un nouvel audit pour le texte complet.` } };
        }
      }
    }

    const { error: erreurSuppression } = await supabase.from("audit_sections").delete().eq("audit_id", auditId);
    if (erreurSuppression) return { error: erreurSuppression };

    const chapitreIndexParUnité = (i) => {
      if (!chapitresDétectés) return null;
      for (let c = 0; c < chapitresDétectés.length; c++) {
        const { indexPremièreUnité, nombreUnités } = chapitresDétectés[c];
        if (i >= indexPremièreUnité && i < indexPremièreUnité + nombreUnités) return c;
      }
      return null;
    };
    const lignes = unités.map((texteSource, i) => ({
      audit_id: auditId, ordre: i + 1, texte_source: texteSource,
      chapitre_index: chapitreIndexParUnité(i),
      images: images?.[i]?.length ? images[i] : null,
    }));
    const { error: erreurInsertion } = await supabase.from("audit_sections").insert(lignes);
    if (erreurInsertion) return { error: erreurInsertion };

    const { error: erreurMaj } = await supabase
      .from("audits")
      .update({
        chapitres_detectes: chapitresDétectés,
        chapitres_confirmes: false,
        apercu_statut: "non_demande",
        apercu_resultat: null,
        preaudit_brouillon: null,
        preaudit_critique_gpt: null,
        preaudit_chapitres_resultats: null,
        preaudit_resultat: null,
        // Affichage seulement (le montant réellement facturé est recalculé côté serveur au paiement).
        ...(prixTTC != null ? { prix_ttc: prixTTC } : {}),
        ...(nombrePages != null ? { nombre_pages: nombrePages } : {}),
      })
      .eq("id", auditId);
    return { error: erreurMaj };
  },

  /** Règles de tarification actives (audit_pricing_rules) — lecture publique,
   *  voir src/lib/tarifCursAudit.js pour le calcul du prix à partir de ces règles. */
  async récupérerReglesPrix() {
    const { data, error } = await supabase
      .from("audit_pricing_rules")
      .select("categorie, cle, libelle, valeur_numerique")
      .eq("actif", true);
    return { data, error };
  },
};

/**
 * Mise en page (référence 60816-01, suite, 24/08/2026) — voir
 * diagnostiquerQualitéImport() dans segmenterCursAudit.js et
 * PRIX_MISE_EN_PAGE dans tarifCursAudit.js. Enregistre juste la demande,
 * statut "en_attente_paiement" : CursAudit n'a pas encore de Stripe, même
 * principe que le statut "brouillon" de l'audit détaillé lui-même —
 * rien n'est réellement encaissé ni exécuté pour l'instant.
 */
export const misEnPageAPI = {
  async demander({ nomFichier, type, prixTTC, nombreMots, nombreUnités, nombreTitresDétectés }) {
    const uid = await userId();
    const { data, error } = await supabase
      .from("demandes_mise_en_page")
      .insert([{
        user_id:                  uid,
        nom_fichier:               nomFichier,
        type,
        prix_ttc:                  prixTTC,
        nombre_mots:                nombreMots,
        nombre_unites:              nombreUnités,
        nombre_titres_detectes:     nombreTitresDétectés,
        statut:                     "en_attente_paiement",
      }])
      .select()
      .single();
    return { data, error };
  },
};


// ─── PARTIE DU JEU DE MOTS (30/09/2026) ─────────────────────────────────
// Voir 2026-09-30-parties-jeu-de-mots.sql. Une partie en cours par compte.
// `indisponible: true` = la table n'existe pas encore (migration non
// exécutée) ou le réseau/la session font défaut : l'appelant retombe sur la
// sauvegarde locale (JeuDeMots.jsx), sans erreur bloquante.
const tableAbsente = (error) =>
  !!error && (["42P01", "PGRST205", "PGRST204"].includes(error.code) || /does not exist|schema cache|Could not find the table/i.test(error.message || ""));

export const partiesJeuMotsAPI = {
  async charger() {
    const uid = await userId();
    if (!uid) return { etat: null, indisponible: true };
    const { data, error } = await supabase.from("parties_jeu_de_mots").select("etat").eq("user_id", uid).maybeSingle();
    if (error) return { etat: null, indisponible: true, tableAbsente: tableAbsente(error), error };
    return { etat: data?.etat ?? null, indisponible: false };
  },
  async sauvegarder(etat) {
    const uid = await userId();
    if (!uid) return { indisponible: true };
    const { error } = await supabase.from("parties_jeu_de_mots").upsert([{ user_id: uid, etat }], { onConflict: "user_id" });
    return error ? { indisponible: true, tableAbsente: tableAbsente(error), error } : { indisponible: false };
  },
  async effacer() {
    const uid = await userId();
    if (!uid) return { indisponible: true };
    const { error } = await supabase.from("parties_jeu_de_mots").delete().eq("user_id", uid);
    return error ? { indisponible: true, tableAbsente: tableAbsente(error), error } : { indisponible: false };
  },
};


// ─── Questionnaire de démarrage (01/11/2026) ─────────────────────────────────
// Table `reponses_questionnaire` : projet_id, question_id, reponse (jsonb { valeur }). Le schéma exact (colonne user_id,
// contrainte d'unicité) n'est pas dans le dépôt : on lit puis on met à jour OU on insère, sans dépendre d'un upsert, et
// on retente sans `user_id` si la colonne n'existe pas.
export const reponsesQuestionnaireAPI = {
  async lire(projetId) {
    const { data, error } = await supabase.from("reponses_questionnaire").select("question_id, reponse").eq("projet_id", projetId);
    const parId = {};
    (data || []).forEach((r) => { parId[r.question_id] = r.reponse; });
    return { data: parId, error };
  },

  async enregistrer(projetId, questionId, valeur) {
    const reponse = { valeur };
    const { data: existant, error: errLecture } = await supabase
      .from("reponses_questionnaire").select("question_id").eq("projet_id", projetId).eq("question_id", questionId).limit(1);
    if (errLecture) return { error: errLecture };
    if (existant?.length) {
      return supabase.from("reponses_questionnaire").update({ reponse }).eq("projet_id", projetId).eq("question_id", questionId);
    }
    const uid = await userId();
    let res = await supabase.from("reponses_questionnaire").insert({ user_id: uid, projet_id: projetId, question_id: questionId, reponse });
    if (res.error && /user_id/i.test(res.error.message || "")) {
      res = await supabase.from("reponses_questionnaire").insert({ projet_id: projetId, question_id: questionId, reponse });
    }
    return res;
  },
};
