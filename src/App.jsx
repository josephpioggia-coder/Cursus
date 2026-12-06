/**
 * CURSUS — App.jsx (version Supabase)
 *
 * État global branché sur Supabase via src/lib/api.js
 * Authentification via src/lib/auth.jsx
 * Le localStorage n'est plus utilisé.
 *
 * Version i18n (chantier 04/07/2026) :
 * - Tous les textes d'interface statiques passent par t('common.xxx') / useTranslation
 * - GENRES et STATUTS restent en français (valeurs canoniques internes,
 *   voir note de fin de fichier)
 * - langueProjet propagée depuis projetActif.langue vers CopiloteIA et
 *   QuestionnaireIntention (colonne `langue` sur `projets`, défaut 'fr' —
 *   à confirmer que la migration existe déjà, sinon fallback sur 'fr' suffit)
 *
 * MODIF 20/07/2026 (a) : ajout de trouverContexteHiérarchique() — calcule,
 * pour le nœud ouvert dans l'éditeur, le titre de sa Partie parente et les
 * titres des chapitres frères déjà nommés. Transmis à CopiloteIA pour que
 * l'aide au démarrage d'un chapitre SANS TITRE s'appuie sur ce contexte réel.
 *
 * MODIF 21/07/2026 : la promotion d'un nœud (bouton ⬆) change désormais
 * AUSSI son type, pas seulement sa position. Une scène directement sous un
 * chapitre, une fois promue, devient elle-même un chapitre (frère de son
 * ancien parent) ; un chapitre promu devient une partie. Règle : le nœud
 * promu prend le type de son ANCIEN PARENT, puisqu'il devient son frère.
 * Corrige aussi un bug d'affichage du bouton ⬆ (voir NœudStructure).
 */

import InstallerCursus from "./components/InstallerCursus.jsx";
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAuth, NouveauMotDePasse } from "./lib/auth.jsx";
import EntreePublique from "./components/Accueil.jsx";
import { projetsAPI, nœudsAPI, abonnementsAPI, stylesProjetAPI } from "./lib/api.js";
import { supabase } from "./lib/supabase.js";
import { journaliserErreur } from "./lib/journalErreurs.js";
import Editeur from "./components/Editeur.jsx";
import TableauDeBord from "./components/TableauDeBord.jsx";
import Bibliotheque from "./components/Bibliotheque.jsx";
import { MentionsLegales, CGV, PolitiqueConfidentialite } from "./components/PagesLegales.jsx";
import ModeEmploi from "./components/ModeEmploi.jsx";
import CarnetIdees from "./components/CarnetIdees.jsx";
import SalleDesJeux from "./components/SalleDesJeux.jsx";
import PauseBouger from "./components/PauseBouger.jsx";
import PagePauseBouger from "./components/PagePauseBouger.jsx";
import CopiloteIA from "./components/CopiloteIA.jsx";
import VolumeReference from "./components/VolumeReference.jsx";
import ImportDocx from "./components/ImportDocx.jsx";
import IncorporerMatiere from "./components/IncorporerMatiere.jsx";
import Tarification from "./components/Tarification.jsx";
import CursAudit from "./components/CursAudit.jsx";
import CursAuditListe from "./components/CursAuditListe.jsx";
import CursAuditDetail from "./components/CursAuditDetail.jsx";
import Administration from "./components/Administration.jsx";
import Supervision from "./components/Supervision.jsx";
import JournalErreurs from "./components/JournalErreurs.jsx";
import UsageVoix from "./components/UsageVoix.jsx";
import UsageIA from "./components/UsageIA.jsx";
import EcranChoixEspace from "./components/EcranChoixEspace.jsx";
import PorteAbonnement from "./components/PorteAbonnement.jsx";
import QuestionnaireIntention from "./components/QuestionnaireIntention.jsx";
import { estComplet as estCompletQuestionnaire } from "./lib/questionnaireDemarrage.js";
import AideFAQ from "./components/AideFAQ.jsx";
import QuestionRapide from "./components/QuestionRapide.jsx";
import BarriereErreur from "./components/BarriereErreur.jsx";
import { exporterProjetWord, FORMATS_PAGE } from "./lib/exportWord.js";
import { exporterDossierCreation } from "./lib/exportDossierWord.js";
import { construirePlan } from "./lib/planDuLivre.js";

// ─── Constantes ────────────────────────────────────────────────────────────────
// Valeurs canoniques internes — NE PAS traduire ici (voir note de fin de fichier).
// Genres + couleurs associées — proposition Joseph du 05/07/2026.
// "Autre" ajouté par Claude (hors liste initiale) pour couvrir les cas
// qui ne rentrent dans aucune des 10 catégories — gris neutre par défaut.
// "Spiritualité" : deux couleurs proposées (blanc cassé / indigo) ; indigo
// retenu car un blanc cassé serait quasi invisible en pastille/badge. À
// confirmer avec Joseph si besoin.
const GENRE_COULEURS = {
  "Méthode":                        "#378ADD", // bleu — rigueur, structure, confiance
  "Psychologie / Thérapie":         "#7A9B76", // vert sauge — croissance, équilibre, soin
  "Philosophie":                    "#7F77DD", // violet — réflexion, profondeur
  "Recherche / Sciences humaines":  "#3F4650", // gris anthracite — neutralité, sérieux
  "Comparaison / Intégration":      "#D85A30", // orange — mise en relation, créativité
  "Développement personnel":        "#BA7517", // ocre / jaune doré — évolution personnelle
  "Spiritualité":                   "#4A4E9E", // indigo — intériorité, transcendance
  "Roman / Témoignage":             "#8B2635", // bordeaux — émotion, vécu
  "Guide pratique":                 "#0FA3A3", // turquoise — accessibilité, action
  "Formation / Pédagogie":          "#5AAEDB", // bleu clair — apprentissage
  "Autre":                          "#8A8A8A", // gris neutre — ajout Claude, hors liste initiale
};
const GENRES = Object.keys(GENRE_COULEURS);
const STATUTS = ["En cours", "En pause", "Terminé", "Idée"];
const COULEURS = Object.values(GENRE_COULEURS);

const STRUCTURE_TYPES_META = {
  partie: { enfant: "chapitre", icone: "📂" },
  chapitre: { enfant: "scene", icone: "📄" },
  // Une scène peut désormais contenir d'autres scènes (18/07/2026) — permet
  // d'ajouter un niveau sous "Pour aller plus loin" ou "Repères de lecture",
  // et autant de niveaux supplémentaires que nécessaire ensuite, sans avoir
  // à inventer un nouveau type à chaque fois.
  scene: { enfant: "scene", icone: "✏️" },
};

// Zones de visibilité par nœud — chantier 28/07/2026. Un seul manuscrit,
// plusieurs régimes de visibilité, plusieurs sorties possibles : scènes en
// zone réservée (version intégrale vs version famille du témoignage),
// notes méthodologiques du MAAT (édition praticiens vs grand public),
// brouillons jamais exportés par défaut. La zone est stockée en base
// (colonne `noeuds.zone`, DEFAULT 'corps') ; un nœud sans zone est traité
// partout comme 'corps' — les projets existants se comportent strictement
// comme avant tant qu'on ne touche à rien.
// ⚠️ badge "🚧" (brouillon) et non "✏️", déjà pris par l'icône de scène.
const ZONES_META = {
  corps:     { label: "Corps du texte", badge: null, couleur: null },
  reserve:   { label: "Réservé",        badge: "🔒", couleur: "#8B2635" },
  methodo:   { label: "Méthodologique", badge: "📎", couleur: "#3F4650" },
  brouillon: { label: "Brouillon",      badge: "🚧", couleur: "#BA7517" },
};

// ─── Utilitaires ────────────────────────────────────────────────────────────────

const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const dateAujourd = (langue = "fr") => new Date().toLocaleDateString(langue === "en" ? "en-GB" : "fr-BE", {
  day: "numeric", month: "long", year: "numeric",
});

const compterMots = (texte = "") =>
  texte.trim() === "" ? 0 : texte.trim().split(/\s+/).length;

const totalMotsProjet = (nœuds = []) => {
  let total = 0;
  const parcourir = (liste) => {
    for (const n of liste) {
      total += compterMots(n.texte);
      if (n.enfants?.length) parcourir(n.enfants);
    }
  };
  parcourir(nœuds);
  return total;
};

// ─── Composant : Badge statut ────────────────────────────────────────────────────
// Le libellé affiché (statut) reste la valeur canonique française pour l'instant
// (voir note de fin de fichier) ; seul le style est géré ici.

function BadgeStatut({ statut }) {
  const styles = {
    "En cours":  { bg: "#EEEDFE", color: "#534AB7" },
    "En pause":  { bg: "#FAEEDA", color: "#854F0B" },
    "Terminé":   { bg: "#EAF3DE", color: "#3B6D11" },
    "Idée":      { bg: "#F1EFE8", color: "#5F5E5A" },
  };
  const s = styles[statut] || styles["Idée"];
  return (
    <span style={{
      background: s.bg, color: s.color,
      fontSize: 11, fontWeight: 500,
      padding: "2px 8px", borderRadius: 20,
    }}>
      {statut}
    </span>
  );
}

// ─── Composant : Barre de progression ───────────────────────────────────────────

function BarreProgression({ valeur, max, couleur }) {
  const pct = Math.min(100, Math.round((valeur / (max || 1)) * 100));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{
        flex: 1, height: 4,
        background: "var(--border)", borderRadius: 4, overflow: "hidden",
      }}>
        <div style={{
          width: `${pct}%`, height: "100%",
          background: couleur, borderRadius: 4,
          transition: "width 0.4s ease",
        }} />
      </div>
      <span style={{ fontSize: 11, color: "var(--texte-tertiaire)", minWidth: 28, textAlign: "right" }}>
        {pct}%
      </span>
    </div>
  );
}

// ─── Composant : Nœud de structure (récursif) ────────────────────────────────────

function NœudStructure({ nœud, profondeur = 0, projetCouleur, sélectionné, onSélectionner, onAjouter, onRenommer, onSupprimer, onDéplacer, estPremier, estDernier, dernierNœudVisitéId, onChangerType, estRacine, onPromouvoir, onRétrograder, onChangerZone, zonesMasquées, nœudsRepliés, onBasculerRepli, multiSélection, onClicNœud, presseGardé }) {
  const { t } = useTranslation("common");
  // Repli/dépli — état porté par le parent (VueProjet) via `nœudsRepliés`
  // depuis le 01/08/2026, pour permettre un "Tout replier" global en plus du
  // triangle individuel. Défaut : ouvert (comme avant ce chantier).
  const ouvert = !nœudsRepliés?.has(nœud.id);
  const [enRenommage, setEnRenommage] = useState(false);
  const [nomTemp, setNomTemp] = useState(nœud.titre);
  const [survol, setSurvol] = useState(false);

  // Masquage visuel par zone — chantier 28/07/2026. Purement visuel :
  // aucune suppression, aucun impact données. Un nœud masqué emporte
  // visuellement ses enfants (le return est avant leur rendu récursif),
  // cohérent avec la règle d'export "un nœud exclu exclut tout ce qu'il
  // contient". Les hooks ci-dessus restent appelés avant ce return —
  // obligatoire pour respecter les règles des hooks React.
  const zoneNœud = nœud.zone || "corps";
  if (zonesMasquées?.includes(zoneNœud)) return null;

  const aDesEnfants = nœud.enfants?.length > 0;
  const typeInfo = STRUCTURE_TYPES_META[nœud.type];
  const peutAjouter = typeInfo.enfant !== null;
  const labelType = t(`structureTypes.${nœud.type}`);
  const labelEnfant = typeInfo.enfant ? t(`structureTypes.${typeInfo.enfant}`) : "";

  const validerRenommage = () => {
    if (nomTemp.trim()) onRenommer(nœud.id, nomTemp.trim());
    setEnRenommage(false);
  };

  // Sélection multiple (Ctrl/Shift-clic) — chantier 02/08/2026. Distincte de
  // `sélectionné` (aperçu simple) : un nœud peut être dans les deux à la
  // fois, ou dans aucun. `presseGardé` marque les nœuds actuellement coupés
  // (en attente d'un "Coller" ailleurs) — style pointillé, comme dans un
  // explorateur de fichiers classique.
  const enMultiSélection = multiSélection?.has(nœud.id);
  const estCoupé = presseGardé?.includes(nœud.id);

  return (
    <div style={{ marginLeft: profondeur * 16 }}>
      <div
        onMouseEnter={() => setSurvol(true)}
        onMouseLeave={() => setSurvol(false)}
        onClick={(e) => onClicNœud ? onClicNœud(nœud.id, e) : onSélectionner(nœud.id)}
        style={{
          display: "flex", alignItems: "center", gap: 6,
          padding: "5px 8px", borderRadius: 6, cursor: "pointer",
          // Marqueur "dernier nœud visité" — rendu plus visible le
          // 02/08/2026 à la demande de Joseph (le fond gris uni #ccc
          // passait inaperçu) : trame diagonale dans la couleur du
          // projet (celle choisie au lancement du livre), au lieu d'un
          // gris neutre — reconnaissable même en un coup d'œil rapide
          // dans une longue structure.
          background: enMultiSélection
            ? `${projetCouleur}28`
            : sélectionné === nœud.id
              ? `${projetCouleur}18`
              : dernierNœudVisitéId === nœud.id
                ? `repeating-linear-gradient(45deg, ${projetCouleur}26, ${projetCouleur}26 5px, ${projetCouleur}0a 5px, ${projetCouleur}0a 10px)`
                : survol ? "var(--surface-hover)" : "transparent",
          borderLeft: sélectionné === nœud.id || enMultiSélection
            ? `2px solid ${projetCouleur}`
            : dernierNœudVisitéId === nœud.id
              ? `3px solid ${projetCouleur}`
              : "2px solid transparent",
          outline: enMultiSélection ? `1px solid ${projetCouleur}60` : "none",
          outlineOffset: -1,
          opacity: estCoupé ? 0.5 : 1,
          borderStyle: estCoupé ? "dashed" : undefined,
          transition: "all 0.15s",
        }}
      >
        {/* Chevron */}
        {aDesEnfants ? (
          <span
            onClick={(e) => { e.stopPropagation(); onBasculerRepli?.(nœud.id); }}
            style={{
              fontSize: 10, color: "var(--texte-tertiaire)",
              transform: ouvert ? "rotate(90deg)" : "rotate(0deg)",
              transition: "transform 0.2s", userSelect: "none", width: 12,
              flexShrink: 0,
            }}
          >▶</span>
        ) : <span style={{ width: 12, flexShrink: 0 }} />}

        {/* Icône type */}
        <span style={{ fontSize: 13, flexShrink: 0 }}>{typeInfo.icone}</span>

        {/* Titre ou champ renommage */}
        {enRenommage ? (
          <input
            autoFocus
            value={nomTemp}
            onChange={(e) => setNomTemp(e.target.value)}
            onBlur={validerRenommage}
            onKeyDown={(e) => { if (e.key === "Enter") validerRenommage(); if (e.key === "Escape") setEnRenommage(false); }}
            onClick={(e) => e.stopPropagation()}
            style={{
              flex: 1, minWidth: 0, border: "none", background: "transparent",
              fontSize: 13, color: "var(--texte-primaire)", outline: "none",
              fontFamily: "inherit",
            }}
          />
        ) : (
          // CORRECTIF 21/07/2026 — BUG DU BOUTON ⬆ INVISIBLE : cette balise
          // avait `flex: 1` mais pas `minWidth: 0`. En flexbox, un élément
          // avec flex:1 ne peut par défaut jamais rétrécir sous la largeur
          // de son propre contenu (min-width:auto implicite) — même avec
          // "overflow: hidden, textOverflow: ellipsis" posés dessus. Avec
          // beaucoup de boutons d'action affichés au survol (↑ ↓ + ⬆ menu
          // ✎ ✕), la ligne entière devenait alors plus large que le
          // panneau, et les derniers boutons (dont ⬆, souvent le plus à
          // droite) se retrouvaient poussés hors de la zone visible, sans
          // scroll horizontal évident pour l'utilisateur — d'où "invisible
          // malgré un code correct". minWidth: 0 corrige ça en autorisant
          // enfin le titre à rétrécir et l'ellipse à s'appliquer.
          <span style={{
            flex: 1, minWidth: 0, fontSize: 13,
            color: sélectionné === nœud.id ? projetCouleur : "var(--texte-secondaire)",
            fontWeight: sélectionné === nœud.id ? 500 : 400,
            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
          }}>
            {nœud.titre}
          </span>
        )}

        {/* Badge de zone — discret, seulement pour les zones hors corps.
            Chantier 28/07/2026. */}
        {ZONES_META[zoneNœud]?.badge && (
          <span
            title={`Zone : ${ZONES_META[zoneNœud].label}`}
            style={{ fontSize: 10, flexShrink: 0, opacity: 0.85 }}
          >
            {ZONES_META[zoneNœud].badge}
          </span>
        )}

        {/* Mots du nœud */}
        {compterMots(nœud.texte) > 0 && (
          <span style={{ fontSize: 10, color: "var(--texte-tertiaire)", flexShrink: 0 }}>
            {compterMots(nœud.texte).toLocaleString("fr-FR")}
          </span>
        )}

        {/* Actions au survol */}
        {survol && !enRenommage && (
          <div style={{ display: "flex", gap: 2, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
            {!estPremier && (
              <button onClick={() => onDéplacer(nœud.id, "haut")} style={btnIconStyle} title={t("actions.monter")}>↑</button>
            )}
            {!estDernier && (
              <button onClick={() => onDéplacer(nœud.id, "bas")} style={btnIconStyle} title={t("actions.descendre")}>↓</button>
            )}
            {peutAjouter && (
              <button onClick={() => onAjouter(nœud.id, typeInfo.enfant)} style={btnIconStyle} title={t("actions.ajouter", { label: labelEnfant })}>+</button>
            )}
            {!estRacine && (
              <button onClick={() => onPromouvoir(nœud.id)} style={btnIconStyle} title="Faire remonter d'un niveau (devient frère de son parent actuel, et prend son type)">⬆</button>
            )}
            {!estPremier && (
              <button onClick={() => onRétrograder(nœud.id)} style={btnIconStyle} title="Faire descendre d'un niveau (devient enfant du frère précédent, et prend son type)">⬇</button>
            )}
            <select
              value={nœud.type}
              onChange={(e) => onChangerType(nœud.id, e.target.value)}
              onClick={(e) => e.stopPropagation()}
              title="Changer de niveau"
              style={{ fontSize: 10, border: "0.5px solid #ddd", borderRadius: 4, background: "#fff", color: "#777", padding: "1px 2px", fontFamily: "inherit", cursor: "pointer" }}
            >
              <option value="partie">📂 Partie</option>
              <option value="chapitre">📄 Chapitre</option>
              <option value="scene">✏️ Scène</option>
            </select>
            {/* Sélecteur de zone de visibilité — chantier 28/07/2026.
                Même facture que le sélecteur de type juste au-dessus. */}
            <select
              value={zoneNœud}
              onChange={(e) => onChangerZone(nœud.id, e.target.value)}
              onClick={(e) => e.stopPropagation()}
              title={`Zone de visibilité : ${ZONES_META[zoneNœud].label} — détermine dans quelles versions exportées ce nœud (et tout ce qu'il contient) apparaît`}
              style={{ fontSize: 10, border: "0.5px solid #ddd", borderRadius: 4, background: "#fff", color: ZONES_META[zoneNœud].couleur || "#777", padding: "1px 2px", fontFamily: "inherit", cursor: "pointer" }}
            >
              <option value="corps">Corps</option>
              <option value="reserve">🔒 Réservé</option>
              <option value="methodo">📎 Méthodo</option>
              <option value="brouillon">🚧 Brouillon</option>
            </select>
            <button onClick={() => setEnRenommage(true)} style={btnIconStyle} title={t("actions.renommer")}>✎</button>
            <span style={{ width: 6 }} />
            <button onClick={() => onSupprimer(nœud.id)} style={{ ...btnIconStyle, color: "#E24B4A" }} title={t("actions.supprimer")}>✕</button>
          </div>
        )}
      </div>

      {/* Enfants récursifs */}
      {ouvert && nœud.enfants?.map((enfant, index) => (
        <NœudStructure
          key={enfant.id}
          nœud={enfant}
          profondeur={profondeur + 1}
          projetCouleur={projetCouleur}
          sélectionné={sélectionné}
          onSélectionner={onSélectionner}
          onAjouter={onAjouter}
          onRenommer={onRenommer}
          onSupprimer={onSupprimer}
          onDéplacer={onDéplacer}
          estPremier={index === 0}
          estDernier={index === nœud.enfants.length - 1}
          dernierNœudVisitéId={dernierNœudVisitéId}
          onChangerType={onChangerType}
          estRacine={false}
          onPromouvoir={onPromouvoir}
          onRétrograder={onRétrograder}
          onChangerZone={onChangerZone}
          zonesMasquées={zonesMasquées}
          nœudsRepliés={nœudsRepliés}
          onBasculerRepli={onBasculerRepli}
          multiSélection={multiSélection}
          onClicNœud={onClicNœud}
          presseGardé={presseGardé}
        />
      ))}
    </div>
  );
}

const btnIconStyle = {
  background: "none", border: "none", cursor: "pointer",
  fontSize: 12, color: "var(--texte-tertiaire)",
  padding: "1px 4px", borderRadius: 4,
  fontFamily: "inherit",
};

// ─── Composant : Carte projet (vue liste) ─────────────────────────────────────────

function CarteProjet({ projet, onOuvrir, onSupprimer }) {
  const { t } = useTranslation("common");
  const [survol, setSurvol] = useState(false);
  const mots = totalMotsProjet(projet.structure);

  return (
    <div
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
      style={{
        background: "var(--surface)",
        border: `0.5px solid ${survol ? projet.couleur + "60" : "var(--border)"}`,
        borderRadius: 12, padding: "1.25rem",
        cursor: "pointer", transition: "all 0.2s",
        transform: survol ? "translateY(-1px)" : "none",
      }}
      onClick={() => onOuvrir(projet.id)}
    >
      {/* En-tête */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 10, height: 10, borderRadius: "50%",
            background: projet.couleur, flexShrink: 0,
          }} />
          <div>
            <div style={{ fontSize: 15, fontWeight: 500, color: "var(--texte-primaire)" }}>
              {projet.titre}
            </div>
            <div style={{ fontSize: 12, color: "var(--texte-tertiaire)", marginTop: 2 }}>
              {projet.genre}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <BadgeStatut statut={projet.statut} />
          {survol && (
            <button
              onClick={(e) => { e.stopPropagation(); onSupprimer(projet.id); }}
              style={{ ...btnIconStyle, color: "#E24B4A", fontSize: 14 }}
              title={t("carteProjet.supprimerTitre")}
            >✕</button>
          )}
        </div>
      </div>

      {/* Description */}
      {projet.description && (
        <p style={{ fontSize: 13, color: "var(--texte-secondaire)", marginBottom: 12, lineHeight: 1.5 }}>
          {projet.description}
        </p>
      )}

      {/* Progression */}
      <BarreProgression valeur={mots} max={projet.objectifMots} couleur={projet.couleur} />

      {/* Stats */}
      <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
        <span style={{ fontSize: 11, color: "var(--texte-tertiaire)" }}>
          {t("carteProjet.motsRediges", { count: mots })}
        </span>
        <span style={{ fontSize: 11, color: "var(--texte-tertiaire)" }}>
          {t("carteProjet.objectif", { count: projet.objectifMots })}
        </span>
        <span style={{ fontSize: 11, color: "var(--texte-tertiaire)", marginLeft: "auto" }}>
          {t("parties", { count: projet.structure?.length || 0 })}
        </span>
      </div>
    </div>
  );
}

// ─── Composant : Formulaire nouveau projet ────────────────────────────────────────

function FormulaireProjet({ onCréer, onAnnuler }) {
  const { t } = useTranslation("common");
  const [form, setForm] = useState({
    titre: "", genre: "Méthode", statut: "En cours",
    couleur: GENRE_COULEURS["Méthode"], objectifMots: 80000, description: "",
  });
  // Tant que l'auteur n'a pas choisi une couleur à la main, elle suit le genre
  // sélectionné. Dès qu'il clique une pastille, la couleur devient indépendante.
  const [couleurManuelle, setCouleurManuelle] = useState(false);

  const màj = (champ, val) => {
    if (champ === "genre" && !couleurManuelle) {
      setForm((f) => ({ ...f, genre: val, couleur: GENRE_COULEURS[val] || f.couleur }));
    } else {
      setForm((f) => ({ ...f, [champ]: val }));
    }
  };

  const choisirCouleur = (c) => {
    setCouleurManuelle(true);
    màj("couleur", c);
  };

  const valider = () => {
    if (!form.titre.trim()) return;
    onCréer({
      id: genId(),
      ...form,
      objectifMots: Number(form.objectifMots) || 80000,
      dateCreation: new Date().toISOString().slice(0, 10),
      structure: [],
    });
  };

  return (
    <div style={{
      background: "var(--surface)",
      border: "0.5px solid var(--border)",
      borderRadius: 12, padding: "1.5rem",
    }}>
      <h3 style={{ fontSize: 16, fontWeight: 500, marginBottom: 20, color: "var(--texte-primaire)" }}>
        {t("formulaireProjet.titre")}
      </h3>

      <div style={{ display: "grid", gap: 14 }}>
        {/* Titre */}
        <div>
          <label style={labelStyle}>{t("formulaireProjet.titreChamp")}</label>
          <input
            autoFocus
            value={form.titre}
            onChange={(e) => màj("titre", e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") valider(); }}
            placeholder={t("formulaireProjet.titrePlaceholder")}
            style={inputStyle}
          />
        </div>

        {/* Genre + Statut */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label style={labelStyle}>{t("formulaireProjet.genre")}</label>
            <select value={form.genre} onChange={(e) => màj("genre", e.target.value)} style={inputStyle}>
              {GENRES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>{t("formulaireProjet.statut")}</label>
            <select value={form.statut} onChange={(e) => màj("statut", e.target.value)} style={inputStyle}>
              {STATUTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Objectif mots */}
        <div>
          <label style={labelStyle}>{t("formulaireProjet.objectifMots")}</label>
          <input
            type="number"
            value={form.objectifMots}
            onChange={(e) => màj("objectifMots", e.target.value)}
            min={1000} max={500000} step={1000}
            style={inputStyle}
          />
        </div>

        {/* Description */}
        <div>
          <label style={labelStyle}>{t("formulaireProjet.description")}</label>
          <textarea
            value={form.description}
            onChange={(e) => màj("description", e.target.value)}
            placeholder={t("formulaireProjet.descriptionPlaceholder")}
            rows={2}
            style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }}
          />
        </div>

        {/* Couleur */}
        <div>
          <label style={labelStyle}>{t("formulaireProjet.couleur")}</label>
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            {COULEURS.map((c) => (
              <div
                key={c}
                onClick={() => choisirCouleur(c)}
                style={{
                  width: 28, height: 28, borderRadius: "50%",
                  background: c, cursor: "pointer",
                  border: form.couleur === c ? `3px solid var(--texte-primaire)` : "3px solid transparent",
                  transition: "border 0.15s",
                }}
              />
            ))}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          <button onClick={valider} style={btnPrimaryStyle(form.couleur)}>
            {t("formulaireProjet.creer")}
          </button>
          <button onClick={onAnnuler} style={btnSecondaryStyle}>
            {t("formulaireProjet.annuler")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Composant : Vue projet (structure du manuscrit) ─────────────────────────────

function VueProjet({ projet, onMàjStructure, onRetour, onOuvrirÉditeur, dernierNœudVisitéId }) {
  const { t } = useTranslation("common");
  const [sélectionné, setSélectionné] = useState(null);
  // Zones actuellement masquées dans l'arborescence (visuel uniquement) —
  // chantier 28/07/2026. Défaut : tout afficher.
  const [zonesMasquées, setZonesMasquées] = useState([]);
  // Nœuds actuellement repliés dans l'arborescence (visuel uniquement,
  // ensemble d'ids) — ajouté 01/08/2026, à la demande de Joseph, pour éviter
  // une liste sans fin de chapitres/sous-chapitres. Le triangle par nœud
  // (existant) bascule un seul id ; les boutons "Tout replier"/"Tout
  // déplier" ci-dessous agissent sur l'ensemble d'un coup. Défaut : tout
  // déplié, comme avant ce chantier.
  const [nœudsRepliés, setNœudsRepliés] = useState(() => new Set());
  const basculerRepli = useCallback((id) => {
    setNœudsRepliés((prev) => {
      const suivant = new Set(prev);
      if (suivant.has(id)) suivant.delete(id); else suivant.add(id);
      return suivant;
    });
  }, []);
  const toutReplier = useCallback(() => {
    const avecEnfants = new Set();
    const parcourir = (liste) => {
      for (const n of liste || []) {
        if (n.enfants?.length) { avecEnfants.add(n.id); parcourir(n.enfants); }
      }
    };
    parcourir(projet.structure);
    setNœudsRepliés(avecEnfants);
  }, [projet.structure]);
  const toutDéplier = useCallback(() => setNœudsRepliés(new Set()), []);
  const mots = totalMotsProjet(projet.structure);

  // Zones (hors corps) réellement présentes dans le projet — les chips de
  // masquage ne s'affichent que pour elles : un projet qui n'utilise pas
  // les zones garde une interface strictement identique à avant.
  const zonesPrésentes = (() => {
    const trouvées = new Set();
    const parcourir = (liste) => {
      for (const n of liste || []) {
        const z = n.zone || "corps";
        if (z !== "corps") trouvées.add(z);
        if (n.enfants?.length) parcourir(n.enfants);
      }
    };
    parcourir(projet.structure);
    return Object.keys(ZONES_META).filter((z) => trouvées.has(z));
  })();

  // Trouve un nœud dans l'arbre local (pour calculer l'ordre du prochain enfant)
  const trouverNœudLocal = (liste, id) => {
    for (const n of liste) {
      if (n.id === id) return n;
      const trouvé = trouverNœudLocal(n.enfants || [], id);
      if (trouvé) return trouvé;
    }
    return null;
  };

  // CORRECTIF 16/07/2026 — CRITIQUE : cette fonction ne faisait auparavant
  // qu'une mise à jour locale (setProjets), sans jamais appeler nœudsAPI.créer().
  // Résultat : les parties/chapitres créés dans l'interface n'existaient QUE
  // dans le navigateur, avec un identifiant local inventé (genId()) — jamais
  // transmis à Supabase. Le texte qu'on y écrivait ensuite tentait de se
  // sauvegarder sur un identifiant que le serveur ne connaissait pas, échouant
  // silencieusement. Toute perte de contenu constatée sur les projets créés
  // avant ce correctif vient de là : le texte n'a jamais été réellement
  // enregistré, il n'a pas été "effacé" après coup.
  const ajouterNœud = useCallback(async (parentId, type) => {
    const estRacine = parentId === projet.id;
    const typeRéel = estRacine ? "partie" : type;
    const parentRéel = trouverNœudLocal(projet.structure, parentId);
    // CORRECTIF 14/08/2026 — se baser sur le NOMBRE de frères pour calculer
    // le nouvel `ordre` suppose que les `ordre` existants sont une suite
    // continue sans trou ni doublon. Ce n'était pas garanti (voir correctif
    // du même jour sur promouvoirNœud/rétrograderNœud) : un nouveau nœud
    // pouvait alors s'intercaler au milieu de ses frères au lieu d'apparaître
    // en dernier. On se base désormais sur le plus grand `ordre` réel + 1.
    const ordreMax = (liste) => liste.reduce((max, n) => Math.max(max, n.ordre ?? 0), 0);
    const ordre = estRacine
      ? ordreMax(projet.structure || []) + 1
      : ordreMax(parentRéel?.enfants || []) + 1;

    const { data, error } = await nœudsAPI.créer({
      type: typeRéel,
      titre: `${t(`structureTypes.${typeRéel}`)} sans titre`,
      ordre,
      parentId: estRacine ? null : parentId,
      texte: "",
    }, projet.id);

    if (error || !data) {
      journaliserErreur("VueProjet:ajouterNœud", error?.message || "Échec de création sans erreur explicite", projet.id);
      window.alert(t("erreur.creationNoeud") || "Impossible de créer cet élément. Réessayez ou contactez le support.");
      return;
    }

    const nouveauNœud = { id: data.id, type: data.type, titre: data.titre, texte: data.texte || "", zone: data.zone || "corps", enfants: [] };

    if (estRacine) {
      onMàjStructure(projet.id, [...(projet.structure || []), nouveauNœud]);
    } else {
      const insérer = (liste) =>
        liste.map((n) => {
          if (n.id === parentId) {
            return { ...n, enfants: [...(n.enfants || []), nouveauNœud] };
          }
          return { ...n, enfants: insérer(n.enfants || []) };
        });
      onMàjStructure(projet.id, insérer(projet.structure || []));
    }
  }, [projet, onMàjStructure, t]);

  // CORRECTIF 16/07/2026 — même problème : ne persistait pas en base.
  const renommerNœud = useCallback(async (nœudId, nouveauTitre) => {
    const { error } = await nœudsAPI.renommer(nœudId, nouveauTitre);
    if (error) {
      journaliserErreur("VueProjet:renommerNœud", error.message, projet.id);
      window.alert(t("erreur.renommageNoeud") || "Impossible de renommer cet élément.");
      return;
    }
    const renommer = (liste) =>
      liste.map((n) =>
        n.id === nœudId
          ? { ...n, titre: nouveauTitre }
          : { ...n, enfants: renommer(n.enfants || []) }
      );
    onMàjStructure(projet.id, renommer(projet.structure || []));
  }, [projet, onMàjStructure, t]);

  // Change le niveau d'un nœud (partie / chapitre / scène) sans changer sa
  // position dans l'arbre — ajouté 18/07/2026.
  const changerTypeNœud = useCallback(async (nœudId, nouveauType) => {
    const { error } = await nœudsAPI.changerType(nœudId, nouveauType);
    if (error) {
      journaliserErreur("VueProjet:changerTypeNœud", error.message, projet.id);
      window.alert("Impossible de changer le niveau de cet élément.");
      return;
    }
    const changer = (liste) =>
      liste.map((n) =>
        n.id === nœudId
          ? { ...n, type: nouveauType }
          : { ...n, enfants: changer(n.enfants || []) }
      );
    onMàjStructure(projet.id, changer(projet.structure || []));
  }, [projet, onMàjStructure]);

  // Change la zone de visibilité d'un nœud — chantier 28/07/2026.
  // Contrairement à la promotion/rétrogradation, la zone ne cascade PAS
  // automatiquement sur les enfants : elle le PROPOSE. Deux raisons :
  // 1) pour l'export, marquer le seul nœud parent suffit déjà à emporter
  //    tout son contenu (règle "un nœud exclu exclut tout ce qu'il
  //    contient" dans exportWord.js) ;
  // 2) mais cascader rend les badges 🔒 visibles sur chaque enfant dans
  //    l'arborescence, ce qui peut être voulu (cartographie d'un coup
  //    d'œil) ou non (bruit visuel). L'auteur décide.
  // Si la cascade est acceptée, elle s'applique à TOUS les descendants
  // (pas seulement les enfants directs) — une demi-cascade laisserait des
  // petits-enfants incohérents avec la zone de leur sous-arbre.
  const changerZoneNœud = useCallback(async (nœudId, nouvelleZone) => {
    const nœudCible = trouverNœudLocal(projet.structure, nœudId);
    if (!nœudCible) return;

    const descendants = [];
    const collecter = (n) => (n.enfants || []).forEach((e) => { descendants.push(e); collecter(e); });
    collecter(nœudCible);

    let appliquerAuxDescendants = false;
    if (descendants.length > 0) {
      appliquerAuxDescendants = window.confirm(
        `Appliquer aussi la zone « ${ZONES_META[nouvelleZone].label} » aux ${descendants.length} élément(s) contenus dans « ${nœudCible.titre} » ?\n\n` +
        `OK — oui, tout le contenu porte la même zone (badges visibles partout).\n` +
        `Annuler — seulement « ${nœudCible.titre} » (à l'export, son contenu suivra de toute façon son sort).`
      );
    }

    const ids = [nœudId, ...(appliquerAuxDescendants ? descendants.map((d) => d.id) : [])];
    const résultats = await Promise.all(ids.map((id) => nœudsAPI.changerZone(id, nouvelleZone)));
    const échec = résultats.find((r) => r.error);
    if (échec) {
      journaliserErreur("VueProjet:changerZoneNœud", échec.error.message, projet.id);
      window.alert("Impossible de changer la zone de cet élément. Vérifiez que la migration Supabase du 28/07/2026 (colonne zone) a bien été exécutée.");
      return;
    }

    const idsModifiés = new Set(ids);
    const màj = (liste) =>
      liste.map((n) => ({
        ...n,
        zone: idsModifiés.has(n.id) ? nouvelleZone : (n.zone || "corps"),
        enfants: màj(n.enfants || []),
      }));
    onMàjStructure(projet.id, màj(projet.structure || []));
  }, [projet, onMàjStructure]);

  // Fait sortir un nœud de son parent actuel pour qu'il devienne le frère de
  // ce parent (remonte d'un niveau dans la hiérarchie). Ajouté 18/07/2026,
  // en réponse au constat que ni le sélecteur de type ni les flèches
  // monter/descendre ne permettaient ce changement de niveau réel.
  //
  // MODIF 21/07/2026 — la promotion change désormais AUSSI le type du nœud,
  // pas seulement sa position. Règle : le nœud promu prend le type de son
  // ANCIEN PARENT, puisqu'il devient son frère (une scène directement sous
  // un chapitre devient elle-même un chapitre une fois promue ; un chapitre
  // promu devient une partie). Cette règle reste correcte même pour des
  // scènes imbriquées à plusieurs niveaux (scène dans scène dans chapitre) :
  // promouvoir la scène la plus profonde la fait juste devenir sœur de sa
  // scène-parente immédiate, donc son type reste "scene" — inchangé, et
  // c'est le comportement voulu.
  const trouverContextePourPromotion = (liste, id, parentCourant = null, grandParentCourant = null) => {
    for (const n of liste) {
      if (n.id === id) {
        return {
          idParentActuel: parentCourant ? parentCourant.id : null,
          typeParentActuel: parentCourant ? parentCourant.type : null,
          idNouveauParent: grandParentCourant ? grandParentCourant.id : null,
        };
      }
      if (n.enfants?.length) {
        const résultat = trouverContextePourPromotion(n.enfants, id, n, parentCourant);
        if (résultat) return résultat;
      }
    }
    return null;
  };

  const promouvoirNœud = useCallback(async (nœudId) => {
    const contexte = trouverContextePourPromotion(projet.structure || [], nœudId);
    if (!contexte || !contexte.idParentActuel) return; // déjà à la racine

    // Le nœud promu prend le type de son ancien parent (voir note ci-dessus).
    // Si l'ancien parent n'a pas de type identifiable (cas normalement
    // impossible ici puisqu'on vient de vérifier idParentActuel), on
    // retombe sur "partie" par prudence plutôt que de planter.
    const nouveauType = contexte.typeParentActuel || "partie";

    const { error: erreurParent } = await nœudsAPI.changerParent(nœudId, contexte.idNouveauParent);
    if (erreurParent) {
      journaliserErreur("VueProjet:promouvoirNœud", erreurParent.message, projet.id);
      window.alert("Impossible de déplacer cet élément vers un niveau supérieur.");
      return;
    }

    // Deuxième appel, séparé : si celui-ci échoue, la position a quand même
    // changé (le plus important) — on prévient sans tout annuler, l'auteur
    // peut ajuster le type manuellement via le menu déroulant.
    if (nouveauType !== undefined) {
      const { error: erreurType } = await nœudsAPI.changerType(nœudId, nouveauType);
      if (erreurType) {
        journaliserErreur("VueProjet:promouvoirNœud (type)", erreurType.message, projet.id);
        window.alert("L'élément a été déplacé, mais son niveau (icône) n'a pas pu être mis à jour automatiquement. Vous pouvez le corriger via le menu déroulant à côté de son titre.");
      }
    }

    // CASCADE 21/07/2026 — sans ça, promouvoir un chapitre en partie laissait
    // ses scènes directes au type "scene", incohérent sous une partie (dont
    // le type d'enfant attendu est "chapitre") : il fallait alors les
    // reclasser une par une manuellement. Un seul niveau de cascade suffit —
    // les petits-enfants restent cohérents automatiquement grâce à
    // l'auto-imbrication des scènes (l'enfant d'une scène est une scène).
    const nœudAvantExtraction = trouverNœudLocal(projet.structure, nœudId);
    const nouveauTypeEnfants = STRUCTURE_TYPES_META[nouveauType]?.enfant;
    let enfantsMisÀJour = nœudAvantExtraction?.enfants || [];
    if (nouveauTypeEnfants) {
      const enfantsÀCorriger = enfantsMisÀJour.filter((e) => e.type !== nouveauTypeEnfants);
      if (enfantsÀCorriger.length > 0) {
        const résultats = await Promise.all(
          enfantsÀCorriger.map((e) => nœudsAPI.changerType(e.id, nouveauTypeEnfants))
        );
        const échec = résultats.find((r) => r.error);
        if (échec) {
          journaliserErreur("VueProjet:promouvoirNœud (cascade enfants)", échec.error.message, projet.id);
          window.alert("L'élément a été promu, mais certains de ses éléments enfants directs n'ont pas pu être reclassés automatiquement. Vérifiez leur niveau via le menu déroulant si besoin.");
        }
        const idsCorrigés = new Set(enfantsÀCorriger.map((e) => e.id));
        enfantsMisÀJour = enfantsMisÀJour.map((e) => idsCorrigés.has(e.id) ? { ...e, type: nouveauTypeEnfants } : e);
      }
    }

    let nœudExtrait = null;
    const extraire = (liste) =>
      liste
        .filter((n) => {
          if (n.id === nœudId) { nœudExtrait = { ...n, type: nouveauType, enfants: enfantsMisÀJour }; return false; }
          return true;
        })
        .map((n) => ({ ...n, enfants: extraire(n.enfants || []) }));

    const structureSansNœud = extraire(projet.structure || []);

    // CORRECTIF 14/08/2026 — le nœud promu conservait l'`ordre` qu'il avait
    // dans son ANCIENNE fratrie. Ça n'avait aucun effet visible tant que la
    // page n'était pas rechargée (l'affichage local suit l'ordre du tableau,
    // pas le champ `ordre`), mais au rechargement suivant, trierEnfants()
    // retrie par `ordre` et le nœud atterrit n'importe où parmi ses nouveaux
    // frères — cause du "bordel" et des positions incohérentes signalés par
    // Joseph le 14/08/2026. On renumérote donc toute la fratrie d'arrivée
    // (0, 1, 2...) et on persiste ces nouvelles valeurs en base.
    let listeAffectée = null;
    const insérerAprèsAncienParent = (liste) => {
      const idx = liste.findIndex((n) => n.id === contexte.idParentActuel);
      if (idx !== -1) {
        const copie = [...liste];
        copie.splice(idx + 1, 0, nœudExtrait);
        const renumérotée = copie.map((n, i) => ({ ...n, ordre: i }));
        listeAffectée = renumérotée;
        return renumérotée;
      }
      return liste.map((n) => ({ ...n, enfants: insérerAprèsAncienParent(n.enfants || []) }));
    };

    const nouvelleStructure = insérerAprèsAncienParent(structureSansNœud);

    if (listeAffectée) {
      const { error: erreurOrdre } = await nœudsAPI.réordonner(
        listeAffectée.map((n) => ({ id: n.id, ordre: n.ordre }))
      );
      if (erreurOrdre) {
        journaliserErreur("VueProjet:promouvoirNœud (ordre)", erreurOrdre.message, projet.id);
        window.alert("L'élément a été promu, mais sa position n'a pas pu être enregistrée durablement. Elle pourrait se réinitialiser au prochain rechargement.");
      }
    }

    onMàjStructure(projet.id, nouvelleStructure);
  }, [projet, onMàjStructure]);

  // Fait entrer un nœud comme dernier enfant de son frère précédent —
  // descend d'un niveau dans la hiérarchie. Symétrique de promouvoirNœud
  // ci-dessus. Ajouté le 21/07/2026, à la demande de Joseph : "si on monte
  // on doit pouvoir descendre de niveau".
  // Règle : le nœud rétrogradé prend le type ENFANT de son nouveau parent
  // (le frère qui le précède) — une partie rétrogradée sous une autre
  // partie devient un chapitre ; un chapitre rétrogradé sous un autre
  // chapitre devient une scène ; une scène rétrogradée sous une autre
  // scène reste une scène (imbrication).
  const rétrograderNœud = useCallback(async (nœudId) => {
    const trouverFratrieEtIndexPourRétrogradation = (liste) => {
      const index = liste.findIndex((n) => n.id === nœudId);
      if (index !== -1) return { fratrie: liste, index };
      for (const n of liste) {
        const trouvé = trouverFratrieEtIndexPourRétrogradation(n.enfants || []);
        if (trouvé) return trouvé;
      }
      return null;
    };

    const résultat = trouverFratrieEtIndexPourRétrogradation(projet.structure || []);
    if (!résultat) return;
    const { fratrie, index } = résultat;
    if (index === 0) return; // pas de frère précédent pour devenir son nouveau parent

    const nouveauParent = fratrie[index - 1];
    const nouveauType = STRUCTURE_TYPES_META[nouveauParent.type]?.enfant;
    if (!nouveauType) return; // sécurité : ne devrait jamais arriver (tous les types ont un enfant défini)

    const { error: erreurParent } = await nœudsAPI.changerParent(nœudId, nouveauParent.id);
    if (erreurParent) {
      journaliserErreur("VueProjet:rétrograderNœud", erreurParent.message, projet.id);
      window.alert("Impossible de déplacer cet élément vers un niveau inférieur.");
      return;
    }

    const { error: erreurType } = await nœudsAPI.changerType(nœudId, nouveauType);
    if (erreurType) {
      journaliserErreur("VueProjet:rétrograderNœud (type)", erreurType.message, projet.id);
      window.alert("L'élément a été déplacé, mais son niveau (icône) n'a pas pu être mis à jour automatiquement. Vous pouvez le corriger via le menu déroulant à côté de son titre.");
    }

    // CASCADE 21/07/2026 — symétrique de celle de promouvoirNœud : une
    // partie rétrogradée en chapitre doit voir ses chapitres directs
    // devenir des scènes, sinon la hiérarchie reste incohérente.
    const nœudAvantExtraction = trouverNœudLocal(projet.structure, nœudId);
    const nouveauTypeEnfants = STRUCTURE_TYPES_META[nouveauType]?.enfant;
    let enfantsMisÀJour = nœudAvantExtraction?.enfants || [];
    if (nouveauTypeEnfants) {
      const enfantsÀCorriger = enfantsMisÀJour.filter((e) => e.type !== nouveauTypeEnfants);
      if (enfantsÀCorriger.length > 0) {
        const résultats = await Promise.all(
          enfantsÀCorriger.map((e) => nœudsAPI.changerType(e.id, nouveauTypeEnfants))
        );
        const échec = résultats.find((r) => r.error);
        if (échec) {
          journaliserErreur("VueProjet:rétrograderNœud (cascade enfants)", échec.error.message, projet.id);
          window.alert("L'élément a été rétrogradé, mais certains de ses éléments enfants directs n'ont pas pu être reclassés automatiquement. Vérifiez leur niveau via le menu déroulant si besoin.");
        }
        const idsCorrigés = new Set(enfantsÀCorriger.map((e) => e.id));
        enfantsMisÀJour = enfantsMisÀJour.map((e) => idsCorrigés.has(e.id) ? { ...e, type: nouveauTypeEnfants } : e);
      }
    }

    let nœudExtrait = null;
    const extraire = (liste) =>
      liste
        .filter((n) => {
          if (n.id === nœudId) { nœudExtrait = { ...n, type: nouveauType, enfants: enfantsMisÀJour }; return false; }
          return true;
        })
        .map((n) => ({ ...n, enfants: extraire(n.enfants || []) }));

    const structureSansNœud = extraire(projet.structure || []);

    // CORRECTIF 14/08/2026 — même problème que promouvoirNœud (voir sa note
    // ci-dessus) : le nœud rétrogradé conservait l'`ordre` de son ancienne
    // fratrie, ce qui le plaçait n'importe où parmi ses nouveaux frères au
    // prochain rechargement. On renumérote donc tous les enfants du nouveau
    // parent (0, 1, 2...) et on persiste ces valeurs en base.
    let listeAffectée = null;
    const insérerCommeDernierEnfant = (liste) =>
      liste.map((n) => {
        if (n.id === nouveauParent.id) {
          const nouveauxEnfants = [...(n.enfants || []), nœudExtrait].map((e, i) => ({ ...e, ordre: i }));
          listeAffectée = nouveauxEnfants;
          return { ...n, enfants: nouveauxEnfants };
        }
        return { ...n, enfants: insérerCommeDernierEnfant(n.enfants || []) };
      });

    const nouvelleStructure = insérerCommeDernierEnfant(structureSansNœud);

    if (listeAffectée) {
      const { error: erreurOrdre } = await nœudsAPI.réordonner(
        listeAffectée.map((n) => ({ id: n.id, ordre: n.ordre }))
      );
      if (erreurOrdre) {
        journaliserErreur("VueProjet:rétrograderNœud (ordre)", erreurOrdre.message, projet.id);
        window.alert("L'élément a été rétrogradé, mais sa position n'a pas pu être enregistrée durablement. Elle pourrait se réinitialiser au prochain rechargement.");
      }
    }

    onMàjStructure(projet.id, nouvelleStructure);
  }, [projet, onMàjStructure]);

  // CORRECTIF 16/07/2026 — même problème : ne persistait pas en base.
  // Trouve le titre d'un nœud dans l'arbre, pour l'afficher dans la
  // confirmation de suppression — pour que l'auteur sache précisément ce
  // qu'il s'apprête à effacer, pas juste "cet élément".
  const trouverTitreNœud = (liste, id) => {
    for (const n of liste) {
      if (n.id === id) return n.titre;
      const trouvé = trouverTitreNœud(n.enfants || [], id);
      if (trouvé) return trouvé;
    }
    return null;
  };

  // Trouve un nœud complet (pas juste son titre) pour pouvoir compter ses
  // descendants avant suppression.
  const trouverNœudComplet = (liste, id) => {
    for (const n of liste) {
      if (n.id === id) return n;
      const trouvé = trouverNœudComplet(n.enfants || [], id);
      if (trouvé) return trouvé;
    }
    return null;
  };

  const compterDescendants = (nœud) => {
    let total = 0;
    for (const enfant of nœud.enfants || []) {
      total += 1 + compterDescendants(enfant);
    }
    return total;
  };

  // CORRECTIF 18/07/2026 — CRITIQUE : la suppression n'exigeait auparavant
  // aucune confirmation, alors que les boutons "renommer" (✎) et "supprimer"
  // (✕) sont très proches l'un de l'autre. Un chapitre entier a été perdu
  // par un clic accidentel. La suppression en base est définitive (pas de
  // corbeille) — la confirmation est donc la seule protection réelle tant
  // qu'il n'existe pas de corbeille ou d'historique permanent (voir mémoire
  // sur le chantier d'historique daté, toujours en attente).
  //
  // CORRECTIF 18/07/2026 (bis) — la confirmation ci-dessus ne prévenait pas
  // que la suppression est en CASCADE : supprimer un chapitre supprime aussi
  // silencieusement tout ce qu'il contient. Un second chapitre a été perdu
  // de cette façon le jour même. Le message indique désormais explicitement
  // le nombre d'éléments enfants qui seront supprimés avec.
  const supprimerNœud = useCallback(async (nœudId) => {
    const nœudCible = trouverNœudComplet(projet.structure || [], nœudId);
    const titre = nœudCible?.titre || "cet élément";
    const nbDescendants = nœudCible ? compterDescendants(nœudCible) : 0;

    const message = nbDescendants > 0
      ? (t("confirmations.supprimerNoeudAvecEnfants", { titre, count: nbDescendants }) ||
         `Supprimer « ${titre} » ET ses ${nbDescendants} éléments enfants (sous-parties, notes, bibliographie) ? Cette action est définitive et ne peut pas être annulée.`)
      : (t("confirmations.supprimerNoeud", { titre }) ||
         `Supprimer « ${titre} » ? Cette action est définitive et ne peut pas être annulée.`);

    const confirmé = window.confirm(message);
    if (!confirmé) return;

    const { error } = await nœudsAPI.supprimer(nœudId);
    if (error) {
      journaliserErreur("VueProjet:supprimerNœud", error.message, projet.id);
      window.alert(t("erreur.suppressionNoeud") || "Impossible de supprimer cet élément.");
      return;
    }
    const supprimer = (liste) =>
      liste
        .filter((n) => n.id !== nœudId)
        .map((n) => ({ ...n, enfants: supprimer(n.enfants || []) }));
    onMàjStructure(projet.id, supprimer(projet.structure || []));
    if (sélectionné === nœudId) setSélectionné(null);
  }, [projet, onMàjStructure, sélectionné, t]);

  // Échange l'ordre d'un nœud avec son frère adjacent (haut ou bas), au même
  // niveau de la hiérarchie. Utilise nœudsAPI.réordonner(), déjà présente
  // côté API mais jamais branchée à une interface jusqu'au 17/07/2026.
  const déplacerNœud = useCallback(async (nœudId, direction) => {
    // Trouve la liste des frères (même parent) contenant ce nœud, à
    // n'importe quel niveau de l'arbre.
    const trouverFratrieEtIndex = (liste) => {
      const index = liste.findIndex((n) => n.id === nœudId);
      if (index !== -1) return { fratrie: liste, index };
      for (const n of liste) {
        const trouvé = trouverFratrieEtIndex(n.enfants || []);
        if (trouvé) return trouvé;
      }
      return null;
    };

    const résultat = trouverFratrieEtIndex(projet.structure || []);
    if (!résultat) return;
    const { fratrie, index } = résultat;
    const indexCible = direction === "haut" ? index - 1 : index + 1;
    if (indexCible < 0 || indexCible >= fratrie.length) return;

    const nœudA = fratrie[index];
    const nœudB = fratrie[indexCible];
    const ordreA = nœudA.ordre ?? index;
    const ordreB = nœudB.ordre ?? indexCible;

    const { error } = await nœudsAPI.réordonner([
      { id: nœudA.id, ordre: ordreB },
      { id: nœudB.id, ordre: ordreA },
    ]);
    if (error) {
      journaliserErreur("VueProjet:déplacerNœud", error.message, projet.id);
      window.alert(t("erreur.deplacementNoeud") || "Impossible de déplacer cet élément.");
      return;
    }

    // Reconstruit localement la structure avec les deux nœuds échangés et
    // les ordres mis à jour, sans attendre un rechargement complet.
    const échanger = (liste) => {
      const idx = liste.findIndex((n) => n.id === nœudId);
      if (idx !== -1) {
        const idxCible = direction === "haut" ? idx - 1 : idx + 1;
        const copie = [...liste];
        [copie[idx], copie[idxCible]] = [
          { ...copie[idxCible], ordre: ordreA },
          { ...copie[idx], ordre: ordreB },
        ];
        return copie;
      }
      return liste.map((n) => ({ ...n, enfants: échanger(n.enfants || []) }));
    };
    onMàjStructure(projet.id, échanger(projet.structure || []));
  }, [projet, onMàjStructure, t]);

  // ── Sélection multiple, couper/coller et suppression groupée ──
  // Ajouté 02/08/2026, à la demande de Joseph : pouvoir regrouper plusieurs
  // titres pour les couper/déplacer/effacer ensemble, au lieu d'agir un par
  // un. Distinct de `sélectionné` (aperçu simple, inchangé) : Ctrl-clic
  // ajoute/retire un nœud de la sélection multiple, Shift-clic sélectionne
  // la plage visible entre le dernier nœud simplement sélectionné et la
  // cible. Un clic simple (sans touche) vide la sélection multiple et
  // retombe sur le comportement d'avant ce chantier.
  const [multiSélection, setMultiSélection] = useState(() => new Set());
  // Nœuds actuellement "coupés" — en attente d'un "Coller" sur une autre
  // destination. Tant que ce tableau n'est pas vide, aucune suppression
  // Supabase n'a encore eu lieu : c'est un déplacement, pas une copie.
  const [presseGardé, setPresseGardé] = useState([]);

  // Liste des ids VISIBLES dans l'ordre d'affichage actuel (respecte les
  // nœuds repliés) — nécessaire pour calculer une plage Shift-clic de façon
  // cohérente avec ce que l'auteur voit réellement à l'écran.
  const aplatirVisibles = useCallback((liste, profondeur = 0) => {
    const résultat = [];
    for (const n of liste || []) {
      résultat.push(n.id);
      if (n.enfants?.length && !nœudsRepliés.has(n.id)) {
        résultat.push(...aplatirVisibles(n.enfants, profondeur + 1));
      }
    }
    return résultat;
  }, [nœudsRepliés]);

  // `id` est-il un descendant (à n'importe quelle profondeur) de `ancêtreId` ?
  // Sécurité anti-cycle pour le collage (impossible de coller un nœud dans
  // lui-même ou dans l'un de ses propres descendants).
  const estDescendantDe = useCallback((id, ancêtreId) => {
    const ancêtre = trouverNœudLocal(projet.structure, ancêtreId);
    if (!ancêtre) return false;
    const chercher = (n) => (n.enfants || []).some((e) => e.id === id || chercher(e));
    return chercher(ancêtre);
  }, [projet.structure]);

  const basculerMultiSélection = useCallback((id) => {
    setMultiSélection((prev) => {
      const suivant = new Set(prev);
      if (suivant.size === 0 && sélectionné && sélectionné !== id) suivant.add(sélectionné);
      if (suivant.has(id)) suivant.delete(id); else suivant.add(id);
      return suivant;
    });
  }, [sélectionné]);

  const sélectionnerPlage = useCallback((id) => {
    const visibles = aplatirVisibles(projet.structure);
    const ancre = sélectionné || id;
    const iAncre = visibles.indexOf(ancre);
    const iCible = visibles.indexOf(id);
    if (iAncre === -1 || iCible === -1) { setMultiSélection(new Set([id])); return; }
    const [début, fin] = iAncre < iCible ? [iAncre, iCible] : [iCible, iAncre];
    setMultiSélection(new Set(visibles.slice(début, fin + 1)));
  }, [aplatirVisibles, projet.structure, sélectionné]);

  // Point d'entrée unique du clic sur un nœud — répartit selon la touche
  // enfoncée. Un clic simple vide toujours la sélection multiple, y compris
  // celle en cours d'une éventuelle plage précédente.
  const onClicNœud = useCallback((id, e) => {
    if (e.shiftKey) { sélectionnerPlage(id); return; }
    if (e.ctrlKey || e.metaKey) { basculerMultiSélection(id); return; }
    setMultiSélection(new Set());
    setSélectionné(id);
  }, [sélectionnerPlage, basculerMultiSélection]);

  const annulerSélectionMultiple = useCallback(() => setMultiSélection(new Set()), []);
  const annulerCoupe = useCallback(() => setPresseGardé([]), []);

  // "Couper" ne supprime rien tout de suite : il met de côté les ids
  // sélectionnés, en attente d'un "Coller" sur une destination choisie
  // ensuite par un clic simple. Rien n'est envoyé à Supabase à ce stade.
  const couper = useCallback(() => {
    if (multiSélection.size === 0) return;
    setPresseGardé([...multiSélection]);
    setMultiSélection(new Set());
  }, [multiSélection]);

  // Colle les nœuds coupés comme derniers enfants du nœud actuellement
  // sélectionné (aperçu simple). Un seul passage de réordonnancement pour
  // tous les nœuds collés, à la suite des enfants déjà présents.
  const coller = useCallback(async () => {
    if (presseGardé.length === 0 || !sélectionné) return;
    const destinationId = sélectionné;

    if (presseGardé.includes(destinationId) || presseGardé.some((id) => estDescendantDe(destinationId, id))) {
      window.alert("Impossible de coller un élément dans lui-même ou dans l'un de ses propres descendants.");
      return;
    }

    const destination = trouverNœudLocal(projet.structure, destinationId);
    let ordreSuivant = (destination?.enfants?.length || 0) + 1;
    const misÀJour = [];
    for (const id of presseGardé) {
      const { error } = await nœudsAPI.changerParent(id, destinationId);
      if (error) {
        journaliserErreur("VueProjet:coller", error.message, projet.id);
        window.alert("Le déplacement a échoué pour un des éléments coupés. Vérifiez la structure et réessayez.");
        continue;
      }
      misÀJour.push({ id, ordre: ordreSuivant });
      ordreSuivant++;
    }
    if (misÀJour.length > 0) {
      const { error: erreurRéordre } = await nœudsAPI.réordonner(misÀJour);
      if (erreurRéordre) journaliserErreur("VueProjet:coller (réordre)", erreurRéordre.message, projet.id);
    }

    const idsCollés = new Set(misÀJour.map((m) => m.id));
    const nœudsDéplacés = [];
    const retirer = (liste) =>
      liste
        .filter((n) => {
          if (idsCollés.has(n.id)) { nœudsDéplacés.push(n); return false; }
          return true;
        })
        .map((n) => ({ ...n, enfants: retirer(n.enfants || []) }));
    const structureSansNœuds = retirer(projet.structure || []);

    const ordresParId = Object.fromEntries(misÀJour.map((m) => [m.id, m.ordre]));
    const nœudsAvecOrdre = nœudsDéplacés
      .map((n) => ({ ...n, ordre: ordresParId[n.id] ?? n.ordre }))
      .sort((a, b) => a.ordre - b.ordre);

    const insérer = (liste) =>
      liste.map((n) => n.id === destinationId
        ? { ...n, enfants: [...(n.enfants || []), ...nœudsAvecOrdre] }
        : { ...n, enfants: insérer(n.enfants || []) });

    onMàjStructure(projet.id, insérer(structureSansNœuds));
    setPresseGardé([]);
  }, [presseGardé, sélectionné, projet, onMàjStructure, estDescendantDe]);

  // Suppression groupée — même principe de confirmation que la suppression
  // individuelle (voir supprimerNœud plus haut), étendue à plusieurs nœuds.
  // Ne garde que les nœuds sélectionnés qui ne sont pas déjà descendants
  // d'un AUTRE nœud sélectionné (la suppression cascade déjà sur les
  // enfants — supprimer aussi le descendant provoquerait un appel inutile,
  // potentiellement en erreur sur un id déjà supprimé).
  const supprimerSélectionMultiple = useCallback(async () => {
    const ids = [...multiSélection];
    if (ids.length === 0) return;
    const idsRacines = ids.filter((id) => !ids.some((autre) => autre !== id && estDescendantDe(id, autre)));

    const nœudsRacines = idsRacines.map((id) => trouverNœudLocal(projet.structure, id)).filter(Boolean);
    const compterDescendantsLocal = (n) => (n.enfants || []).reduce((acc, e) => acc + 1 + compterDescendantsLocal(e), 0);
    const totalDescendants = nœudsRacines.reduce((acc, n) => acc + compterDescendantsLocal(n), 0);
    const titres = nœudsRacines.map((n) => `« ${n.titre} »`).join(", ");

    const message = totalDescendants > 0
      ? `Supprimer ${nœudsRacines.length} élément(s) sélectionné(s) (${titres}) ET leurs ${totalDescendants} éléments enfants au total ? Cette action est définitive et ne peut pas être annulée.`
      : `Supprimer ${nœudsRacines.length} élément(s) sélectionné(s) (${titres}) ? Cette action est définitive et ne peut pas être annulée.`;

    if (!window.confirm(message)) return;

    const résultats = await Promise.all(idsRacines.map((id) => nœudsAPI.supprimer(id)));
    const échec = résultats.find((r) => r.error);
    if (échec) {
      journaliserErreur("VueProjet:supprimerSélectionMultiple", échec.error.message, projet.id);
      window.alert("La suppression a échoué pour au moins un élément. Vérifiez la structure.");
    }

    const idsRacinesSet = new Set(idsRacines);
    const supprimer = (liste) =>
      liste
        .filter((n) => !idsRacinesSet.has(n.id))
        .map((n) => ({ ...n, enfants: supprimer(n.enfants || []) }));
    onMàjStructure(projet.id, supprimer(projet.structure || []));
    setMultiSélection(new Set());
    if (idsRacinesSet.has(sélectionné)) setSélectionné(null);
  }, [multiSélection, projet, onMàjStructure, estDescendantDe, sélectionné]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* En-tête projet */}
      <div style={{
        padding: "16px 20px",
        borderBottom: "0.5px solid var(--border)",
        display: "flex", alignItems: "center", gap: 12,
      }}>
        <button onClick={onRetour} style={{ ...btnIconStyle, fontSize: 18 }} title={t("actions.retourAuxProjets")}>←</button>
        <div style={{ width: 10, height: 10, borderRadius: "50%", background: projet.couleur }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 500, color: "var(--texte-primaire)" }}>{projet.titre}</div>
          <div style={{ fontSize: 11, color: "var(--texte-tertiaire)" }}>
            {t("mots", { count: mots })} · {projet.genre} · <BadgeStatut statut={projet.statut} />
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: projet.couleur }}>
            {Math.min(100, Math.round((mots / projet.objectifMots) * 100))}%
          </div>
          <div style={{ fontSize: 11, color: "var(--texte-tertiaire)" }}>
            / {projet.objectifMots.toLocaleString("fr-FR")} {t("mots", { count: projet.objectifMots }).replace(/^\S+\s/, "")}
          </div>
        </div>
      </div>

      {/* Barre de progression */}
      <div style={{ padding: "8px 20px", borderBottom: "0.5px solid var(--border)" }}>
        <BarreProgression valeur={mots} max={projet.objectifMots} couleur={projet.couleur} />
      </div>

      {/* Structure — liste scrollable */}
      <div style={{ overflowY: "auto", padding: "12px 12px", maxHeight: sélectionné ? "40%" : "100%" }}>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 8, padding: "0 8px",
        }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: "var(--texte-tertiaire)", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            {t("vueProjet.structureManuscrit")}
          </span>
          {/* Chips de masquage par zone — chantier 28/07/2026. Visibles
              uniquement si le projet contient des nœuds hors corps. Cliquer
              une chip masque/réaffiche visuellement la zone (aucun impact
              données). */}
          {zonesPrésentes.length > 0 && (
            <div style={{ display: "flex", gap: 4 }}>
              {zonesPrésentes.map((z) => {
                const masquée = zonesMasquées.includes(z);
                return (
                  <button
                    key={z}
                    onClick={() =>
                      setZonesMasquées((prev) =>
                        masquée ? prev.filter((x) => x !== z) : [...prev, z]
                      )
                    }
                    title={masquée
                      ? `Réafficher les nœuds « ${ZONES_META[z].label} »`
                      : `Masquer visuellement les nœuds « ${ZONES_META[z].label} » (aucune suppression)`}
                    style={{
                      fontSize: 10, padding: "1px 6px", borderRadius: 10,
                      border: `0.5px solid ${ZONES_META[z].couleur}40`,
                      background: masquée ? "transparent" : `${ZONES_META[z].couleur}12`,
                      color: ZONES_META[z].couleur,
                      opacity: masquée ? 0.45 : 1,
                      cursor: "pointer", fontFamily: "inherit",
                      textDecoration: masquée ? "line-through" : "none",
                    }}
                  >
                    {ZONES_META[z].badge} {ZONES_META[z].label}
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {nœudsRepliés.size > 0 ? (
              <button
                onClick={toutDéplier}
                style={{ fontSize: 11, color: "var(--texte-tertiaire)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}
                title="Déplier toute la structure"
              >
                ▾ Tout déplier
              </button>
            ) : (
              <button
                onClick={toutReplier}
                style={{ fontSize: 11, color: "var(--texte-tertiaire)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}
                title="Replier toute la structure (parties et chapitres visibles, contenu masqué)"
              >
                ▸ Tout replier
              </button>
            )}
            <button
              onClick={() => ajouterNœud(projet.id, "partie")}
              style={{
                fontSize: 11, color: projet.couleur,
                background: "none", border: "none", cursor: "pointer",
                fontFamily: "inherit",
              }}
              title={t("vueProjet.ajouterPartieTitre")}
            >
              {t("vueProjet.ajouterPartie")}
            </button>
          </div>
        </div>

        {/* Barre d'action — sélection multiple / couper / coller / suppression
            groupée. Ajoutée 02/08/2026. Visible seulement quand pertinente,
            pour ne rien changer à l'écran habituel sinon. */}
        {(multiSélection.size > 0 || presseGardé.length > 0) && (
          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "6px 10px", marginBottom: 8, borderRadius: 8,
            background: presseGardé.length > 0 ? "#EEEDFE" : `${projet.couleur}12`,
            border: `0.5px solid ${presseGardé.length > 0 ? "#7F77DD40" : projet.couleur + "40"}`,
            fontSize: 12,
          }}>
            {multiSélection.size > 0 && (
              <>
                <span style={{ color: "var(--texte-secondaire)" }}>
                  {multiSélection.size} sélectionné{multiSélection.size > 1 ? "s" : ""}
                </span>
                <button onClick={couper} style={{ fontSize: 11.5, color: "#534AB7", background: "#fff", border: "0.5px solid #7F77DD40", borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontFamily: "inherit" }}>
                  ✂️ Couper
                </button>
                <button onClick={supprimerSélectionMultiple} style={{ fontSize: 11.5, color: "#E24B4A", background: "#fff", border: "0.5px solid #E24B4A40", borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontFamily: "inherit" }}>
                  🗑 Supprimer
                </button>
                <button onClick={annulerSélectionMultiple} style={{ fontSize: 11.5, color: "var(--texte-tertiaire)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", marginLeft: "auto" }}>
                  Annuler la sélection
                </button>
              </>
            )}
            {presseGardé.length > 0 && (
              <>
                <span style={{ color: "#534AB7" }}>
                  ✂️ {presseGardé.length} coupé{presseGardé.length > 1 ? "s" : ""} — cliquez une destination puis « Coller »
                </span>
                <button
                  onClick={coller}
                  disabled={!sélectionné}
                  title={sélectionné ? "Coller ici" : "Cliquez d'abord sur un titre de destination"}
                  style={{ fontSize: 11.5, fontWeight: 600, color: "#fff", background: sélectionné ? "#7F77DD" : "#c9c6f0", border: "none", borderRadius: 6, padding: "3px 12px", cursor: sélectionné ? "pointer" : "default", fontFamily: "inherit" }}
                >
                  📋 Coller {sélectionné ? `dans « ${trouverNœudLocal(projet.structure, sélectionné)?.titre?.slice(0, 20) || "?"} »` : ""}
                </button>
                <button onClick={annulerCoupe} style={{ fontSize: 11.5, color: "var(--texte-tertiaire)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", marginLeft: "auto" }}>
                  Annuler
                </button>
              </>
            )}
          </div>
        )}

        {projet.structure?.length === 0 ? (
          <div style={{
            textAlign: "center", padding: "32px 16px",
            color: "var(--texte-tertiaire)", fontSize: 13,
          }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>📄</div>
            <div style={{ marginBottom: 8 }}>{t("vueProjet.aucuneStructure")}</div>
            <button
              onClick={() => ajouterNœud(projet.id, "partie")}
              style={btnPrimaryStyle(projet.couleur)}
            >
              {t("vueProjet.ajouterPremierePartie")}
            </button>
          </div>
        ) : (
          projet.structure.map((nœud, index) => (
            <NœudStructure
              key={nœud.id}
              nœud={nœud}
              profondeur={0}
              projetCouleur={projet.couleur}
              sélectionné={sélectionné}
              onSélectionner={setSélectionné}
              onAjouter={ajouterNœud}
              onRenommer={renommerNœud}
              onSupprimer={supprimerNœud}
              onDéplacer={déplacerNœud}
              estPremier={index === 0}
              estDernier={index === projet.structure.length - 1}
              dernierNœudVisitéId={dernierNœudVisitéId}
              onChangerType={changerTypeNœud}
              estRacine={true}
              onPromouvoir={promouvoirNœud}
              onRétrograder={rétrograderNœud}
              onChangerZone={changerZoneNœud}
              zonesMasquées={zonesMasquées}
              nœudsRepliés={nœudsRepliés}
              onBasculerRepli={basculerRepli}
              multiSélection={multiSélection}
              onClicNœud={onClicNœud}
              presseGardé={presseGardé}
            />
          ))
        )}
      </div>

      {/* Panneau : aperçu du nœud sélectionné */}
      {sélectionné && (
        <PanneauNœud
          nœudId={sélectionné}
          structure={projet.structure}
          couleur={projet.couleur}
          onOuvrirÉditeur={(id) => onOuvrirÉditeur(projet.id, id)}
          onMàjTexte={(id, texte) => {
            const màj = (liste) =>
              liste.map((n) =>
                n.id === id ? { ...n, texte } : { ...n, enfants: màj(n.enfants || []) }
              );
            onMàjStructure(projet.id, màj(projet.structure));
          }}
        />
      )}
    </div>
  );
}

// ─── Composant : Panneau du nœud sélectionné ─────────────────────────────────────

function PanneauNœud({ nœudId, structure, couleur, onMàjTexte, onOuvrirÉditeur }) {
  const { t } = useTranslation("common");
  const trouver = (liste, id) => {
    for (const n of liste) {
      if (n.id === id) return n;
      const trouvé = trouver(n.enfants || [], id);
      if (trouvé) return trouvé;
    }
    return null;
  };

  const nœud = trouver(structure, nœudId);
  if (!nœud) return null;

  const mots = compterMots(nœud.texte);
  const aContenu = nœud.texte && nœud.texte.length > 0;

  return (
    <div style={{
      borderTop: `2px solid ${couleur}30`,
      display: "flex", flexDirection: "column",
      flex: 1, minHeight: 0, overflow: "hidden",
      background: `${couleur}04`,
    }}>
      {/* En-tête du panneau */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "10px 16px", borderBottom: `0.5px solid ${couleur}20`,
        flexShrink: 0,
      }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: couleur }}>
          {STRUCTURE_TYPES_META[nœud.type]?.icone} {nœud.titre}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {mots > 0 && (
            <span style={{ fontSize: 11, color: "var(--texte-tertiaire)" }}>
              {t("mots", { count: mots })}
            </span>
          )}
          <button
            onClick={() => onOuvrirÉditeur(nœud.id)}
            style={{
              fontSize: 11, color: "#fff",
              background: couleur, border: "none",
              borderRadius: 6, padding: "5px 12px",
              cursor: "pointer", fontFamily: "inherit", fontWeight: 500,
            }}
          >
            {t("panneauNoeud.ouvrirEditeur")}
          </button>
        </div>
      </div>

      {/* Aperçu du contenu */}
      <div style={{
        flex: 1, overflowY: "auto",
        padding: "16px 20px",
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: 14, lineHeight: 1.8,
        color: "var(--texte-primaire)",
      }}>
        {aContenu ? (
          <div dangerouslySetInnerHTML={{ __html: nœud.texte }} />
        ) : (
          <div style={{
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            height: "100%", gap: 12, color: "var(--texte-tertiaire)",
            textAlign: "center", padding: "24px",
          }}>
            <div style={{ fontSize: 28 }}>✍️</div>
            <div style={{ fontSize: 13 }}>{t("panneauNoeud.chapitreVide")}</div>
            <button
              onClick={() => onOuvrirÉditeur(nœud.id)}
              style={{
                background: couleur, color: "#fff", border: "none",
                borderRadius: 8, padding: "8px 16px", fontSize: 13,
                fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
              }}
            >
              {t("panneauNoeud.commencerAEcrire")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Styles réutilisables ─────────────────────────────────────────────────────────

const labelStyle = {
  display: "block", fontSize: 12, fontWeight: 500,
  color: "var(--texte-secondaire)", marginBottom: 5,
};

const inputStyle = {
  width: "100%", padding: "8px 10px",
  border: "0.5px solid var(--border)", borderRadius: 8,
  fontSize: 13, color: "var(--texte-primaire)",
  background: "var(--surface)", fontFamily: "inherit",
  outline: "none", boxSizing: "border-box",
};

const btnPrimaryStyle = (couleur) => ({
  background: couleur, color: "#fff",
  border: "none", borderRadius: 8,
  padding: "8px 16px", fontSize: 13,
  fontWeight: 500, cursor: "pointer",
  fontFamily: "inherit",
});

const btnSecondaryStyle = {
  background: "transparent",
  border: "0.5px solid var(--border)",
  borderRadius: 8, padding: "8px 16px",
  fontSize: 13, color: "var(--texte-secondaire)",
  cursor: "pointer", fontFamily: "inherit",
};

// ─── Composant principal : App ────────────────────────────────────────────────────

// Mémoire de l'espace choisi (04/10/2026, demande de l'auteur : « quand je clique sur cursus.pro je veux revenir à la
// page de garde, pas être renvoyé dans CursAudit »). Repassé en sessionStorage : l'espace est retenu tant que
// l'onglet reste ouvert (un F5, un aller-retour de paiement ne renvoient pas au choix) mais une NOUVELLE visite
// (nouvel onglet, navigateur rouvert, clic sur cursus.pro) affiche l'écran de choix. Contrepartie assumée : se
// reconnecter dans un nouvel onglet redemande le choix (c'est le défaut corrigé le 07/09/2026 par le passage en
// localStorage — à rétablir si l'auteur le redemande : remplacer sessionStorage par localStorage ci-dessous).
// L'ancienne clé localStorage est supprimée au chargement (sinon elle renverrait encore dans l'ancien espace).
const lireEspace = () => { try { return sessionStorage.getItem("cursus_espace") || null; } catch { return null; } };
// Position de travail (28/10/2026) : après F5 / mise à jour de la page, on revient sur le chapitre ouvert au lieu de la page de garde.
// sessionStorage (comme l'espace) : une nouvelle visite repart de la page de garde.
const lirePosition = () => { try { const p = JSON.parse(sessionStorage.getItem("cursus_position") || "null"); return p && (p.vue === "editeur" || p.vue === "projet") && p.projetId ? p : null; } catch { return null; } };
const ecrirePosition = (p) => { try { if (p) sessionStorage.setItem("cursus_position", JSON.stringify(p)); else sessionStorage.removeItem("cursus_position"); } catch { /* stockage indisponible */ } };
const ecrireEspace = (id) => { try { sessionStorage.setItem("cursus_espace", id); } catch { /* stockage indisponible */ } };
const effacerEspace = () => { try { sessionStorage.removeItem("cursus_espace"); } catch { /* idem */ } };
try { localStorage.removeItem("cursus_espace"); } catch { /* idem */ }

export default function App() {
  const { t } = useTranslation("common");
  const { user, chargement: authChargement, déconnecter, recuperation, finirRecuperation } = useAuth();
  // Choix d'espace (CursEdit / CursAudit, chantier 2) — CORRECTIF 07/09/2026 :
  // était en sessionStorage ("on redemande à chaque nouvelle connexion"),
  // mais signalé par l'auteur du projet comme une vraie gêne : se
  // déconnecter puis se reconnecter renvoyait systématiquement à l'écran de
  // choix au lieu de rouvrir directement le dernier espace utilisé. Passé en
  // localStorage — le choix survit désormais à une déconnexion/reconnexion
  // et à un nouvel onglet, jusqu'à ce qu'on clique explicitement sur
  // "changer d'espace" (changerEspace ci-dessous, toujours disponible).
  const [espace, setEspace] = useState(() => {
    // CORRECTIF 07/09/2026 — retour de paiement Stripe (success_url de
    // creer-session-checkout : "?abonnement=succes&palier=..." pour
    // CursEdit, "?audit=succes&audit_id=..." pour CursAudit) n'était jamais
    // lu ici : un client qui venait de payer retombait systématiquement sur
    // l'écran de choix d'espace au lieu d'entrer directement dans son
    // espace — signalé par l'auteur du projet ("le client qui vient de
    // payer se retrouve coincé à la même page"). Détecté et traité dès
    // l'initialisation de l'état, avant le tout premier rendu : l'écran de
    // choix n'apparaît même pas le temps d'un clignement.
    const params = new URLSearchParams(window.location.search);
    if (params.has("abonnement") || params.has("audit")) {
      const espaceRetour = params.has("audit") ? "cursaudit" : "cursedit";
      ecrireEspace(espaceRetour);
      // Nettoie l'URL pour qu'un rechargement ultérieur (favori, F5) ne
      // re-déclenche pas ce comportement indéfiniment sur une URL de succès
      // devenue obsolète.
      window.history.replaceState({}, "", window.location.pathname);
      return espaceRetour;
    }
    // Lien direct vers un jeu : sans espace déjà choisi, on ouvre CursEdit (pas d'écran de choix en travers).
    if (JEU_PAR_LIEN && !lireEspace()) { ecrireEspace("cursedit"); return "cursedit"; }
    return lireEspace();
  });

  const choisirEspace = (id) => {
    ecrireEspace(id);
    setEspace(id);
  };
  const changerEspace = () => {
    effacerEspace();
    setEspace(null);
  };

  if (authChargement) return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui", color: "#999", fontSize: 14 }}>
      {t("chargement")}
    </div>
  );
  // 28/11/2026 — lien « mot de passe oublié » : choisir le nouveau mot de passe AVANT d'entrer dans l'application.
  if (recuperation && user) return <NouveauMotDePasse email={user.email} onTermine={finirRecuperation} onAnnuler={() => { finirRecuperation(); déconnecter(); }} />;
  if (!user) return <EntreePublique />;
  // 07/09/2026 — "Rejoindre l'offre de lancement" ouvre désormais
  // PageLancement depuis EcranChoixEspace elle-même (autonome, comme
  // CursDecisionPage) — plus besoin de vueInitiale ici pour y accéder via
  // choisirEspace("cursedit"), qui montait tout le shell applicatif juste
  // pour afficher un tarif.
  if (!espace) return <EcranChoixEspace onChoisir={choisirEspace} onDéconnecter={déconnecter} />;

  const appli = <AppConnectée user={user} déconnecter={déconnecter} espaceActif={espace} onChangerEspace={changerEspace} />;
  // 06/11/2026 — CursEdit n'est ouvert qu'avec un abonnement actif ou un code promotionnel (PorteAbonnement).
  if (espace === "cursedit") {
    return (
      <PorteAbonnement estAdmin={user.email === "joseph.pioggia@gmail.com"} onChangerEspace={changerEspace} onDéconnecter={déconnecter}>
        {appli}
      </PorteAbonnement>
    );
  }
  return appli;
}

// ─── Composant : App connectée (après auth) ───────────────────────────────────

// Lien direct vers un jeu (04/10/2026) : « cursus.pro/?jeu=croises » (ou fleches, codes, motus, boggle, long,
// pendu, echelle, meles, grille ; « ?jeu=salle » = la liste des jeux). Lu UNE fois au chargement de la page ;
// remis à null au premier montage de l'app connectée pour qu'un changement d'espace ne rouvre pas le jeu.
let JEU_PAR_LIEN = (() => { try { return new URLSearchParams(window.location.search).get("jeu"); } catch { return null; } })();

function AppConnectée({ user, déconnecter, espaceActif, onChangerEspace }) {
  const { t, i18n } = useTranslation("common");
  const [projets, setProjets]   = useState([]);
  const [chargement, setChargement] = useState(true);
  const [jeuParLien] = useState(JEU_PAR_LIEN);
  useEffect(() => { JEU_PAR_LIEN = null; }, []);
  const [positionSauvée] = useState(() => (JEU_PAR_LIEN || espaceActif !== "cursedit") ? null : lirePosition());
  const [vue, setVue]           = useState(jeuParLien ? "scrabble" : espaceActif === "cursaudit" ? "cursaudit" : (positionSauvée?.vue || "tableau"));
  const [projetActifId, setProjetActifId] = useState(positionSauvée?.projetId || null);
  const [auditActifId, setAuditActifId] = useState(null);
  // Retour vers CursAudit depuis l'éditeur (12/09/2026) — demandé par
  // l'auteur du projet : quand un chapitre a été créé depuis un rapport
  // d'audit ("Envoyer vers CursEdit", voir CursAuditDetail.jsx), il faut
  // pouvoir y retourner directement, pas seulement naviguer via la barre
  // latérale. Passé en 3e argument optionnel à ouvrirÉditeur ; absent
  // (undefined) pour toute navigation normale dans CursEdit, qui n'affiche
  // donc jamais ce bandeau.
  const [auditOrigineId, setAuditOrigineId] = useState(null);
  const rejoindreCursAudit = () => {
    setAuditActifId(auditOrigineId);
    setAuditOrigineId(null);
    setVue("auditdetail");
  };

  // Accès CursEdit selon l'abonnement (16/09/2026, CGV art. 6) — voir
  // abonnementsAPI.statutAccès (api.js) : chargé une fois à l'entrée dans
  // l'espace, transmis à l'éditeur pour verrouiller la saisie si annulé.
  // null tant que non chargé — traité comme "accès complet" par défaut le
  // temps du chargement, pour ne jamais bloquer un compte réellement actif
  // à cause d'un chargement lent (l'inverse — bloquer par défaut — aurait
  // fait clignoter l'éditeur en lecture seule à chaque ouverture).
  const [accèsCursEdit, setAccèsCursEdit] = useState(null);
  useEffect(() => {
    abonnementsAPI.statutAccès().then(({ data }) => { if (data) setAccèsCursEdit(data); });
  }, []);

  // ── Mise en page mobile (23/08/2026) ── La grille "220px 1fr" était figée
  // quelle que soit la largeur d'écran : sur téléphone, ces 220px de barre
  // latérale ne laissaient presque plus de place au contenu, d'où des
  // titres de projet tous tronqués — signalé par l'auteur du projet. Seuil
  // 768px = limite classique tablette/mobile. La barre latérale devient un
  // tiroir qui glisse depuis la gauche (position fixed, transform), ouvert
  // via un bouton hamburger, plutôt qu'une colonne de grille figée.
  const [estMobile, setEstMobile] = useState(() => window.innerWidth <= 768);
  const [menuMobileOuvert, setMenuMobileOuvert] = useState(false);
  useEffect(() => {
    const surRedimensionnement = () => setEstMobile(window.innerWidth <= 768);
    window.addEventListener("resize", surRedimensionnement);
    return () => window.removeEventListener("resize", surRedimensionnement);
  }, []);
  // Referme le tiroir mobile après toute navigation ou changement de projet
  // — évite de laisser le menu ouvert par-dessus le contenu qu'on vient de
  // choisir d'afficher.
  useEffect(() => {
    if (estMobile) setMenuMobileOuvert(false);
  }, [vue, projetActifId, estMobile]);
  // Modale de confirmation de suppression — ajoutée 28/07/2026. null =
  // fermée ; sinon { id, titre, mots, caseCochée }. Remplace window.confirm
  // pour permettre la mise en garde en rouge demandée par Joseph.
  const [confirmationSuppression, setConfirmationSuppression] = useState(null);
  const [nœudActifId, setNœudActifId]     = useState(positionSauvée?.nœudId || null);
  const [importOuvert, setImportOuvert]   = useState(false);
  const [incorporerOuvert, setIncorporerOuvert] = useState(false);
  const [projetVenantDêtreCréé, setProjetVenantDêtreCréé] = useState(null);
  const rappelRefusé = useRef(new Set()); // projets pour lesquels « Plus tard » a été choisi (session en cours)
  const [erreurCréationProjet, setErreurCréationProjet] = useState(null);
  const [rappelIntentionPour, setRappelIntentionPour]     = useState(null);
  const [aideOuverte, setAideOuverte]                     = useState(false);   // fenêtre « Question rapide » (boutons Aide)
  const [centreAideOuvert, setCentreAideOuvert]           = useState(false);   // Centre d'aide (FAQ, pointeur de bouton)
  // Ruban de CursEdit : boutons « Aide » et « Mode d'emploi » (événements émis depuis l'éditeur).
  useEffect(() => {
    const aide = () => setAideOuverte(true);
    const mode = () => setVue("mode-emploi");
    window.addEventListener("cursus-aide", aide);
    window.addEventListener("cursus-mode-emploi", mode);
    return () => { window.removeEventListener("cursus-aide", aide); window.removeEventListener("cursus-mode-emploi", mode); };
  }, []);
  // Volet « Texte de référence » (04/12/2026) : un second chapitre, modifiable en suivi des modifications, à côté de l'éditeur.
  const [voletRefOuvert, setVoletRefOuvert] = useState(() => { try { return sessionStorage.getItem("cursus-volet-ref") === "1"; } catch { return false; } });
  useEffect(() => {
    const basculer = () => setVoletRefOuvert((v) => !v);
    window.addEventListener("cursus-volet-reference", basculer);
    return () => window.removeEventListener("cursus-volet-reference", basculer);
  }, []);
  useEffect(() => { try { sessionStorage.setItem("cursus-volet-ref", voletRefOuvert ? "1" : "0"); } catch { /* ignoré */ } }, [voletRefOuvert]);
  const [exportEnCours, setExportEnCours]                 = useState(false);
  const [formatExport, setFormatExport]                   = useState("a4");
  // Zones de visibilité incluses à l'export Word — chantier 28/07/2026.
  // Défaut : corps seul. Le dernier choix est mémorisé PAR PROJET dans
  // localStorage — simple préférence d'interface, pas une donnée du
  // manuscrit (la règle "le localStorage n'est plus utilisé" de l'en-tête
  // vise les données de projet, perdues jadis faute de Supabase ; une
  // préférence d'affichage re-déductible en deux clics n'en fait pas
  // partie). Confort visé : la "version famille" et la "version
  // praticiens" se ré-exportent à l'identique sans recocher à chaque fois.
  const [zonesExport, setZonesExport]                     = useState(["corps"]);

  useEffect(() => {
    if (!projetActifId) return;
    try {
      const mémo = localStorage.getItem(`cursus-zones-export-${projetActifId}`);
      const parsé = mémo ? JSON.parse(mémo) : null;
      setZonesExport(Array.isArray(parsé) && parsé.length > 0 ? parsé : ["corps"]);
    } catch {
      setZonesExport(["corps"]);
    }
  }, [projetActifId]);

  const basculerZoneExport = (clé) => {
    setZonesExport((prev) => {
      const suivant = prev.includes(clé) ? prev.filter((z) => z !== clé) : [...prev, clé];
      if (suivant.length === 0) return prev; // au moins une zone incluse
      try {
        localStorage.setItem(`cursus-zones-export-${projetActifId}`, JSON.stringify(suivant));
      } catch { /* stockage indisponible : le choix vaut pour la session en cours */ }
      return suivant;
    });
  };

  // ── Largeur redimensionnable du panneau Co-pilote IA ──
  // 28/10/2026 : plus de plafond fixe (560 px) — sur grand écran la colonne restait coincée alors qu'il y avait
  // beaucoup de place ; l'auteur·ice l'ajuste et la largeur est mémorisée sur cet appareil.
  const [largeurPanneau, setLargeurPanneau] = useState(() => {
    try { const v = parseInt(localStorage.getItem("cursus-largeur-copilote"), 10); return v >= 220 ? v : 280; } catch { return 280; }
  });
  // Mobile (04/10/2026) : l'éditeur occupe toute la largeur, le Co-pilote s'ouvre par-dessus (bouton flottant).
  const [copiloteMobileOuvert, setCopiloteMobileOuvert] = useState(false);
  const lecteurLignesRef = useRef(null); // fonction fournie par l'éditeur : texte du chapitre avec numéros de ligne de la marge (Co-pilote)
  const [texteSélectionné, setTexteSélectionné] = useState("");
  const redimensionnementActif = useRef(false);
  const largeurRef = useRef(largeurPanneau);
  largeurRef.current = largeurPanneau;
  const positionDépart = useRef({ x: 0, largeur: 280 });

  const démarrerRedimensionnement = useCallback((e) => {
    e.preventDefault();
    redimensionnementActif.current = true;
    positionDépart.current = { x: e.clientX, largeur: largeurPanneau };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, [largeurPanneau]);

  useEffect(() => {
    const surDéplacement = (e) => {
      if (!redimensionnementActif.current) return;
      const delta = positionDépart.current.x - e.clientX;
      const nouvelleLargeur = positionDépart.current.largeur + delta;
      // Seule borne haute : laisser ~360 px au texte pour qu'il reste utilisable.
      setLargeurPanneau(Math.min(Math.max(220, window.innerWidth - 220 - 360), Math.max(220, nouvelleLargeur)));
    };
    const surRelâchement = () => {
      if (redimensionnementActif.current) {
        redimensionnementActif.current = false;
        try { localStorage.setItem("cursus-largeur-copilote", String(largeurRef.current)); } catch { /* sans stockage */ }
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };
    window.addEventListener("mousemove", surDéplacement);
    window.addEventListener("mouseup", surRelâchement);
    return () => {
      window.removeEventListener("mousemove", surDéplacement);
      window.removeEventListener("mouseup", surRelâchement);
    };
  }, []);

  // L'ADN du projet (10 questions de niveau 1) — socle de démarrage, présenté
  // comme rassurant, pas comme une contrainte juridique. Tant qu'il n'est pas
  // complet, un rappel discret réapparaît à l'ouverture du projet.
  //
  // CORRECTIF 02/08/2026 — BUG SILENCIEUX : ni `adn` ni `réponses` n'étaient
  // vérifiés pour une erreur. Si la requête sur `banque_questions` échoue
  // (ex. policy RLS bloquant la lecture côté client, alors que la table
  // contient bien des lignes vues depuis l'éditeur SQL qui contourne RLS),
  // `data` revient `null` → `(adn || [])` devient un tableau VIDE →
  // `[].every(...)` renvoie `true` par défaut (vrai sur un ensemble vide) →
  // le code croit le questionnaire déjà complet et ne l'affiche JAMAIS,
  // sans la moindre trace d'erreur. Constaté en conditions réelles : la
  // table contenait bien 11 questions de niveau 1 (vérifié par SQL direct),
  // mais le rappel ne s'est jamais affiché sur aucun projet. Toute erreur
  // est désormais journalisée et bloque le calcul plutôt que d'être
  // interprétée à tort comme "rien à répondre".
  useEffect(() => {
    if (!projetActifId || projetVenantDêtreCréé) return;

    const vérifier = async () => {
      const { data: adn, error: erreurAdn } = await supabase
        .from("banque_questions")
        .select("id")
        .eq("niveau", 1);
      if (erreurAdn) {
        journaliserErreur("App:vérifierQuestionnaire (banque_questions)", erreurAdn.message, projetActifId);
        return;
      }

      const { data: réponses, error: erreurRéponses } = await supabase
        .from("reponses_questionnaire")
        .select("question_id, reponse")
        .eq("projet_id", projetActifId);
      if (erreurRéponses) {
        journaliserErreur("App:vérifierQuestionnaire (reponses_questionnaire)", erreurRéponses.message, projetActifId);
        return;
      }

      if (!adn || adn.length === 0) {
        // Aucune question trouvée pour ce niveau — soit la table est
        // réellement vide, soit une policy RLS bloque la lecture sans
        // renvoyer d'erreur explicite. Dans le doute, on N'AFFICHE PAS le
        // rappel (rien à répondre serait pire qu'un faux positif), mais on
        // le journalise pour que ce cas ne reste plus invisible.
        journaliserErreur("App:vérifierQuestionnaire", "banque_questions renvoie 0 ligne pour niveau=1 côté client — vérifier les policies RLS si la table n'est pourtant pas vide en base.", projetActifId);
        return;
      }

      // 01/11/2026 : Q009b (fiction / faits réels) n'est exigée que pour un roman — sinon le rappel ne disparaissait jamais.
      const parId = {};
      (réponses || []).forEach((r) => { parId[r.question_id] = r.reponse; });
      const toutComplet = estCompletQuestionnaire(adn, parId);

      // Pas de rappel en boucle : si l'auteur·ice a dit « Plus tard » pour ce projet pendant cette session, on ne le réaffiche pas.
      setRappelIntentionPour(toutComplet || rappelRefusé.current.has(projetActifId) ? null : projetActifId);
    };
    vérifier();
  }, [projetActifId, projetVenantDêtreCréé]);

  // Chargement des projets depuis Supabase — extrait en fonction réutilisable
  // (12/09/2026) : CursAuditDetail.jsx crée désormais un projet CursEdit
  // directement via projetsAPI/nœudsAPI ("Envoyer vers CursEdit") sans
  // jamais passer par cet état `projets` — projetActif/nœudActif (dérivés de
  // `projets` juste en dessous) restaient introuvables, menant à une page
  // blanche en arrivant sur l'éditeur. onProjetsChanged (passé à
  // CursAuditDetail) permet de rafraîchir cette liste avant de basculer vers
  // l'éditeur, exactement comme au premier chargement.
  const chargerProjets = useCallback(async () => {
    setChargement(true);
    const { data, error } = await projetsAPI.lister();
    if (!error && data) {
      const projetsAvecStructure = await Promise.all(
        data.map(async (p) => {
          const { data: noeuds } = await nœudsAPI.listerParProjet(p.id);
          return { ...normaliserProjet(p), structure: construireArbre(noeuds || []) };
        })
      );
      setProjets(projetsAvecStructure);
    }
    setChargement(false);
  }, []);

  useEffect(() => { chargerProjets(); }, [chargerProjets]);

  // Normalise les noms de colonnes Supabase → noms React (camelCase)
  const normaliserProjet = (p) => ({
    id:           p.id,
    titre:        p.titre,
    genre:        p.genre,
    statut:       p.statut,
    couleur:      p.couleur,
    objectifMots: p.objectif_mots,
    description:  p.description,
    dateCreation: p.date_creation,
    // langue : colonne à confirmer sur `projets` (chantier i18n) — fallback 'fr'
    // tant que la migration n'est pas confirmée exécutée.
    langue:       p.langue || "fr",
    structure:    p.structure || [],
  });

  const construireArbre = (nœudsPlats) => {
    const map = {};
    nœudsPlats.forEach((n) => {
      map[n.id] = { ...n, enfants: [] };
    });
    const racines = [];
    nœudsPlats.forEach((n) => {
      if (n.parent_id && map[n.parent_id]) {
        map[n.parent_id].enfants.push(map[n.id]);
      } else {
        racines.push(map[n.id]);
      }
    });
    racines.forEach((r) => trierEnfants(r));
    return racines;
  };

  const trierEnfants = (nœud) => {
    nœud.enfants?.sort((a, b) => a.ordre - b.ordre);
    nœud.enfants?.forEach(trierEnfants);
  };

  const projetActif = projets.find((p) => p.id === projetActifId);

  // Le projet actif contient-il au moins un nœud hors zone "corps" ?
  // Si non, le sélecteur de zones à l'export ne s'affiche pas du tout :
  // un projet qui n'utilise pas les zones garde une barre d'actions
  // strictement identique à avant le chantier. Chantier 28/07/2026.
  const projetActifUtiliseZones = (() => {
    if (!projetActif) return false;
    const parcourir = (liste) => {
      for (const n of liste || []) {
        if ((n.zone || "corps") !== "corps") return true;
        if (n.enfants?.length && parcourir(n.enfants)) return true;
      }
      return false;
    };
    return parcourir(projetActif.structure);
  })();

  // Synchronise la langue de l'interface i18next sur la langue DU PROJET actif
  // (règle du chantier : la langue est par projet, pas par compte).
  useEffect(() => {
    const langueCible = projetActif?.langue || "fr";
    if (i18n.language !== langueCible) i18n.changeLanguage(langueCible);
  }, [projetActif?.langue, i18n]);

  const trouverNœud = (structure = [], id) => {
    for (const n of structure) {
      if (n.id === id) return n;
      const trouvé = trouverNœud(n.enfants || [], id);
      if (trouvé) return trouvé;
    }
    return null;
  };

  const nœudActif = projetActif ? trouverNœud(projetActif.structure, nœudActifId) : null;

  // Mémorise la position de travail ; si le livre mémorisé n'existe plus (supprimé, autre compte), retour à la page de garde.
  useEffect(() => {
    if (chargement) return;
    if ((vue === "editeur" || vue === "projet") && projetActifId && !projetActif) { setVue("tableau"); setProjetActifId(null); ecrirePosition(null); return; }
    if ((vue === "editeur" || vue === "projet") && projetActif) ecrirePosition({ vue, projetId: projetActifId, nœudId: vue === "editeur" ? nœudActifId : null });
    else if (vue !== "editeur" && vue !== "projet") ecrirePosition(null);
  }, [chargement, vue, projetActifId, nœudActifId, projetActif]);

  // Calcule le contexte hiérarchique d'un nœud (titre de la partie parente,
  // titres des chapitres frères déjà nommés) — utilisé par le co-pilote pour
  // l'aide au démarrage d'un chapitre SANS TITRE. Ajouté le 20/07/2026.
  const trouverContexteHiérarchique = (structure, id) => {
    const chercherChemin = (liste, cible, chemin) => {
      for (const n of liste) {
        if (n.id === cible) return [...chemin, n];
        if (n.enfants?.length) {
          const trouvé = chercherChemin(n.enfants, cible, [...chemin, n]);
          if (trouvé) return trouvé;
        }
      }
      return null;
    };
    const chemin = chercherChemin(structure || [], id, []);
    if (!chemin) return { titrePartieParente: null, titresChapitresVoisins: [] };

    const nœudCible = chemin[chemin.length - 1];
    const parentDirect = chemin.length >= 2 ? chemin[chemin.length - 2] : null;

    // Remonte le chemin pour trouver l'ancêtre le plus proche de type "partie"
    const partieAncêtre = [...chemin].reverse().find((n) => n.type === "partie" && n.id !== nœudCible.id);
    const titrePartieParente = partieAncêtre?.titre || null;

    // Frères du même niveau (même parent direct, ou racine du projet si le
    // nœud est lui-même une partie), limités aux chapitres déjà nommés
    // (on exclut les autres chapitres eux-mêmes encore "sans titre").
    const fratrie = parentDirect ? (parentDirect.enfants || []) : (structure || []);
    const titresChapitresVoisins = fratrie
      .filter((n) => n.id !== nœudCible.id && n.type === "chapitre" && n.titre && !/sans titre|untitled/i.test(n.titre))
      .map((n) => n.titre);

    return { titrePartieParente, titresChapitresVoisins };
  };

  const contexteHiérarchiqueActif = (projetActif && nœudActif)
    ? trouverContexteHiérarchique(projetActif.structure, nœudActif.id)
    : { titrePartieParente: null, titresChapitresVoisins: [] };

  // Plan du livre + chapitre précédent pour le Co-pilote (25/10/2026) — voir
  // src/lib/planDuLivre.js : sans eux, le Co-pilote ne connaît que le chapitre
  // ouvert (ni sommaire, ni titres, ni contenu des autres chapitres).
  const planDuLivreActif = (projetActif && nœudActif)
    ? construirePlan(projetActif.structure, nœudActif.id)
    : { plan: null, précédent: null };

  // Note de cadrage (réf. 14/10/2026) — nœud enfant "methodo" du chapitre
  // actif (ex. objectif/angle importé via ImportDocx en mode "sommaire de
  // travail"), transmis à CopiloteIA comme contexte de rédaction. `enfants`
  // porte déjà tous les champs du nœud (voir construireArbre), pas besoin
  // d'un chargement séparé. S'il y a plusieurs notes "methodo" (cas rare,
  // pas encore d'UI pour en ajouter plusieurs), seule la première trouvée
  // est transmise.
  const noteDeCadrageActive = (nœudActif?.enfants || []).find((e) => (e.zone || "corps") === "methodo")?.texte || "";

  // ── Actions projets ──

  const créerProjet = async (données) => {
    setErreurCréationProjet(null);
    const { data, error } = await projetsAPI.créer(données);
    if (!error && data) {
      const nouveau = { ...normaliserProjet(data), structure: [] };
      setProjets((prev) => [nouveau, ...prev]);
      setProjetActifId(nouveau.id);
      setProjetVenantDêtreCréé(nouveau);
      setVue("projet");
    } else if (error) {
      // 07/09/2026 — jusqu'ici cette erreur était totalement silencieuse :
      // clic sur "Créer" sans rien qui se passe, aucune explication. Devenu
      // un vrai cas d'usage depuis l'ajout du contrôle d'abonnement dans
      // projetsAPI.créer() (même faille que celle fermée pour CursAudit).
      setErreurCréationProjet(error.message || "Impossible de créer ce projet.");
    }
  };

  const ouvrirProjet = (id) => { setProjetActifId(id); setVue("projet"); };

  // « Voir dans le texte » depuis un relevé de « Interroger le livre » (26/11/2026) : ouvre le chapitre puis demande à l'éditeur de chercher l'extrait.
  // L'éditeur peut se remonter après le changement de chapitre : l'événement est donc envoyé deux fois (l'ouverture du panneau est idempotente).
  const ouvrirPassage = (nœudId, requete) => {
    setNœudActifId(nœudId);
    for (const délai of [350, 1300, 2600]) setTimeout(() => window.dispatchEvent(new CustomEvent("cursus-chercher", { detail: { requete, nœudId } })), délai);
  };

  const ouvrirÉditeur = (projetId, nœudId, depuisAuditId) => {
    setProjetActifId(projetId);
    setNœudActifId(nœudId);
    setVue("editeur");
    setAuditOrigineId(depuisAuditId || null);
  };

  // Suppression de projet — ajouté 28/07/2026, remplacé le même jour par une
  // VRAIE modale (plutôt que window.confirm) suite au retour de Joseph :
  // "peux-tu mettre le texte de mise en garde en rouge". window.confirm()
  // est une fenêtre NATIVE du navigateur — aucun CSS de Cursus ne peut
  // l'atteindre, donc aucune couleur n'y est possible. Cette fonction ne
  // fait plus que PRÉPARER la modale ; la suppression réelle se fait dans
  // confirmerSuppressionProjet ci-dessous, déclenchée par le bouton rouge.
  const supprimerProjet = (id) => {
    const projetCible = projets.find((p) => p.id === id);
    if (!projetCible) return;
    setConfirmationSuppression({
      id,
      titre: projetCible.titre,
      mots: totalMotsProjet(projetCible.structure),
      caseCochée: false,
    });
  };

  // Exécute la suppression réelle, une fois la modale confirmée.
  const confirmerSuppressionProjet = async () => {
    if (!confirmationSuppression) return;
    const { id } = confirmationSuppression;
    const { error } = await projetsAPI.supprimer(id);
    if (!error) {
      setProjets((prev) => prev.filter((p) => p.id !== id));
      if (projetActifId === id) { setVue("liste"); setProjetActifId(null); }
    }
    setConfirmationSuppression(null);
  };

  // ── Actions nœuds ──

  const màjStructure = useCallback(async (projetId, nouvelleStructure) => {
    setProjets((prev) =>
      prev.map((p) => p.id === projetId ? { ...p, structure: nouvelleStructure } : p)
    );
  }, []);

  // Met à jour uniquement l'état local (pas d'appel Supabase) — appelé à chaque
  // frappe/collage dans l'éditeur, pour que le co-pilote IA (et tout ce qui lit
  // nœudActif.texte) voie le texte réel immédiatement, sans attendre les 2s de
  // la sauvegarde différée. Correctif 16/07/2026.
  const màjTexteLocal = useCallback((nœudId, html) => {
    setProjets((prev) =>
      prev.map((p) => {
        if (p.id !== projetActifId) return p;
        const màj = (liste) =>
          liste.map((n) =>
            n.id === nœudId ? { ...n, texte: html } : { ...n, enfants: màj(n.enfants || []) }
          );
        return { ...p, structure: màj(p.structure) };
      })
    );
  }, [projetActifId]);

  const sauvegarderNœud = useCallback(async (nœudId, html, controle) => {
    setProjets((prev) =>
      prev.map((p) => {
        if (p.id !== projetActifId) return p;
        const màj = (liste) =>
          liste.map((n) =>
            n.id === nœudId ? { ...n, texte: html } : { ...n, enfants: màj(n.enfants || []) }
          );
        return { ...p, structure: màj(p.structure) };
      })
    );
    // Avec `controle` ({ version, texteConnu }) : écriture refusée si un autre appareil a modifié le texte entre-temps (conflit renvoyé à l'éditeur).
    if (controle && controle.version !== undefined) {
      const r = await nœudsAPI.sauvegarderTexteControle(nœudId, html, controle.version, controle.texteConnu);
      if (r.version) {
        setProjets((prev) => prev.map((p) => {
          if (p.id !== projetActifId) return p;
          const màj = (liste) => liste.map((n) => (n.id === nœudId ? { ...n, mis_a_jour: r.version } : { ...n, enfants: màj(n.enfants || []) }));
          return { ...p, structure: màj(p.structure) };
        }));
      }
      return r;
    }
    return nœudsAPI.sauvegarderTexte(nœudId, html); // { error } : l'éditeur réessaie et signale un échec (03/11/2026)
  }, [projetActifId]);

  // Rechercher / remplacer dans tout le livre : écrit un AUTRE chapitre que celui ouvert (état local + base), erreur renvoyée à l'appelant.
  const écrireAutreNœud = useCallback(async (nœudId, html) => {
    const { error } = await nœudsAPI.sauvegarderTexte(nœudId, html);
    if (!error) màjTexteLocal(nœudId, html);
    return { error };
  }, [màjTexteLocal]);

  // Rechercher / remplacer dans tout le livre : renomme un chapitre ou une partie (base + état local), erreur renvoyée à l'appelant.
  const renommerAutreNœud = useCallback(async (nœudId, titre) => {
    const { error } = await nœudsAPI.renommer(nœudId, titre);
    if (!error) {
      setProjets((prev) => prev.map((p) => {
        if (p.id !== projetActifId) return p;
        const màj = (liste) => liste.map((n) => (n.id === nœudId ? { ...n, titre, enfants: màj(n.enfants || []) } : { ...n, enfants: màj(n.enfants || []) }));
        return { ...p, structure: màj(p.structure) };
      }));
    }
    return { error };
  }, [projetActifId]);

  // Volet « Texte de référence » › « Ajouter un texte » : crée un nouveau nœud (titre + texte collé) juste APRÈS un nœud existant,
  // au même niveau (même parent), puis renumérote les frères. → { data } | { error }
  const ajouterTexteAuLivre = useCallback(async ({ titre, texte, aprèsId, type }) => {
    const proj = projets.find((p) => p.id === projetActifId);
    if (!proj) return { error: { message: "Projet introuvable" } };
    const trouver = (liste, parent) => {
      const i = liste.findIndex((n) => n.id === aprèsId);
      if (i !== -1) return { fratrie: liste, i, parentId: parent };
      for (const n of liste) { const r = trouver(n.enfants || [], n.id); if (r) return r; }
      return null;
    };
    const pos = aprèsId ? trouver(proj.structure || [], null) : null;
    const fratrie = pos ? pos.fratrie : (proj.structure || []);
    const parentId = pos ? pos.parentId : null;
    const typeRéel = type || (pos ? fratrie[pos.i].type : "partie") || "chapitre";
    const échapper = (x) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = String(texte || "").replace(/\r\n?/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
      .map((b) => `<p>${échapper(b).replace(/\n/g, "<br>")}</p>`).join("");
    const { data, error } = await nœudsAPI.créer({ type: typeRéel, titre: titre.trim(), ordre: 0, parentId, texte: html }, proj.id);
    if (error || !data) { journaliserErreur("App:ajouterTexteAuLivre", error?.message || "création sans erreur explicite", proj.id); return { error: error || { message: "Création impossible" } }; }
    const nouveau = { id: data.id, type: data.type, titre: data.titre, texte: data.texte || html, zone: data.zone || "corps", enfants: [] };
    const idx = pos ? pos.i + 1 : fratrie.length;
    const nouvelle = [...fratrie.slice(0, idx), nouveau, ...fratrie.slice(idx)].map((n, k) => ({ ...n, ordre: k + 1 }));
    const aChanger = nouvelle.filter((n, k) => n.id === nouveau.id || (fratrie.find((f) => f.id === n.id)?.ordre ?? -1) !== n.ordre).map((n) => ({ id: n.id, ordre: n.ordre }));
    const r = await nœudsAPI.réordonner(aChanger);
    if (r.error) journaliserErreur("App:ajouterTexteAuLivre:ordre", r.error.message, proj.id);
    const remplacer = (liste, pid) => (pid === parentId ? nouvelle : liste.map((n) => ({ ...n, enfants: remplacer(n.enfants || [], n.id) })));
    setProjets((prev) => prev.map((p) => (p.id === proj.id ? { ...p, structure: remplacer(p.structure || [], null) } : p)));
    return { data: nouveau, ordreNonEnregistré: !!r.error };
  }, [projets, projetActifId]);

  const totalMots = projets.reduce((acc, p) => acc + totalMotsProjet(p.structure), 0);

  return (
    <div style={{
      display: "grid",
      // CORRECTIF MOBILE 30/09/2026 : "1fr" = minmax(auto, 1fr) — la colonne s'élargissait à la
      // largeur MINIMALE de son contenu (la barre du haut, ~712 px), alors que le conteneur (et son
      // fond) restait à la largeur de l'écran : contenu débordant sur fond noir, page dézoomée.
      // minmax(0, 1fr) fige la colonne à la largeur disponible.
      gridTemplateColumns: estMobile ? "minmax(0, 1fr)" : "220px minmax(0, 1fr)",
      gridTemplateRows: "48px minmax(0, 1fr)",
      // CORRECTIF TABLETTE 28/07/2026 : 100dvh (dynamic viewport height) au
      // lieu de 100vh. Sur les navigateurs mobiles/tablettes, 100vh est
      // calculé barre d'adresse MASQUÉE : quand elle est visible, la page
      // est plus haute que l'écran réel et la mise en page déborde ou
      // laisse des zones mortes. 100dvh suit la hauteur réellement
      // disponible à chaque instant. Supporté par tous les navigateurs
      // depuis fin 2022 (Chrome 108+, Safari 15.4+, Samsung Internet 21+) —
      // aucun risque sur les PC de Joseph ni sur la Tab S8.
      height: "100dvh",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      "--surface": "#ffffff",
      "--surface-hover": "#f5f5f5",
      "--border": "#e5e5e5",
      "--texte-primaire": "#1a1a1a",
      "--texte-secondaire": "#555",
      "--texte-tertiaire": "#999",
      background: "#f8f8f8",
    }}>
      {/* ── Barre supérieure ── */}
      <div style={{
        gridColumn: "1 / -1",
        display: "flex", alignItems: "center",
        padding: "0 20px", gap: 16,
        borderBottom: "0.5px solid var(--border)",
        background: "var(--surface)",
      }}>
        {estMobile && (
          <button
            onClick={() => setMenuMobileOuvert((v) => !v)}
            aria-label="Ouvrir le menu"
            style={{
              flexShrink: 0, background: "none", border: "0.5px solid var(--border)",
              borderRadius: 6, width: 30, height: 30, fontSize: 16, cursor: "pointer",
              color: "var(--texte-primaire)", padding: 0,
            }}
          >
            ☰
          </button>
        )}
        <img
          src="/logo-cursus.png"
          alt={t("marque")}
          title={t("marque")}
          style={{ height: 30, width: 30, borderRadius: 6, flexShrink: 0 }}
        />
        <div style={{ flex: 1 }} />
        {/* Sur mobile (30/09/2026) : ces éléments ne tiennent pas sur la largeur d'un téléphone ;
            ils sont repris dans le tiroir (voir « Compte et aide » plus bas). */}
        {!estMobile && (
          <>
        {chargement ? (
          <span style={{ fontSize: 12, color: "var(--texte-tertiaire)" }}>{t("chargement")}</span>
        ) : (
          <span style={{ fontSize: 12, color: "var(--texte-tertiaire)" }}>
            {t("mots", { count: totalMots })} · {t("projets", { count: projets.length })}
          </span>
        )}
        <span style={{ fontSize: 11, color: "var(--texte-tertiaire)" }}>{user.email}</span>
        <button onClick={() => setAideOuverte(true)}
          style={{ fontSize: 11, color: "#7F77DD", background: "none", border: "0.5px solid #7F77DD40", borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontFamily: "inherit" }}>
          {t("aide.bouton")}
        </button>
        <button onClick={() => setVue("mode-emploi")}
          title="Guide complet des fonctionnalités"
          style={{ fontSize: 11, color: "var(--texte-tertiaire)", background: "none", border: "0.5px solid var(--border)", borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontFamily: "inherit" }}>
          Mode d'emploi
        </button>
          </>
        )}
        <button onClick={onChangerEspace}
          title="Changer d'espace (CursEdit / CursAudit)"
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--texte-tertiaire)", background: "none", border: "0.5px solid var(--border)", borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontFamily: "inherit" }}>
          <img
            src={espaceActif === "cursaudit" ? "/logo-cursaudit.png" : "/logo-cursedit.png"}
            alt=""
            style={{ width: 14, height: "auto", borderRadius: 3 }}
          />
          {espaceActif === "cursaudit" ? "CursAudit" : "CursEdit"} ⇄
        </button>
        {!estMobile && (
          <>
        <button onClick={() => setVue("mentions")}
          style={{ fontSize: 11, color: "var(--texte-tertiaire)", background: "none", border: "0.5px solid var(--border)", borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontFamily: "inherit" }}>
          Légal
        </button>
        <button onClick={déconnecter}
          style={{ fontSize: 11, color: "var(--texte-tertiaire)", background: "none", border: "0.5px solid var(--border)", borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontFamily: "inherit" }}>
          {t("deconnexion")}
        </button>
          </>
        )}
      </div>

      {/* ── Fond assombri derrière le tiroir mobile — clic pour refermer ── */}
      {estMobile && menuMobileOuvert && (
        <div
          onClick={() => setMenuMobileOuvert(false)}
          style={{ position: "fixed", top: 48, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)", zIndex: 499 }}
        />
      )}

      {/* ── Sidebar ── */}
      <div style={{
        borderRight: "0.5px solid var(--border)",
        background: "#fafafa",
        display: "flex", flexDirection: "column",
        overflowY: "auto",
        ...(estMobile ? {
          position: "fixed", top: 48, bottom: 0, left: 0, width: 260, zIndex: 500,
          transform: menuMobileOuvert ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.2s ease",
          boxShadow: menuMobileOuvert ? "2px 0 12px rgba(0,0,0,0.15)" : "none",
        } : {}),
      }}>
        {/* Navigation principale */}
        <div style={{ padding: "16px 12px 8px" }}>
          <div style={sectionLabelStyle}>{t("navigation.titre")}</div>
          {[
            { id: "tableau",      label: t("navigation.tableauDeBord"),  icone: "⊞" },
            // "Mes projets" — ajouté 28/07/2026 : la vue "liste" (cartes de
            // projets, avec suppression au survol) existait mais n'était
            // reliée à AUCUNE entrée de navigation — on n'y accédait que par
            // détour (après suppression du projet actif, notamment). C'est
            // désormais l'accès officiel à la gestion des projets.
            { id: "liste",        label: t("vues.mesProjets"),           icone: "📚" },
            { id: "editeur",      label: t("navigation.editeur"),        icone: "✍️" },
            { id: "bibliotheque", label: t("navigation.bibliotheque"),   icone: "📚" },
            { id: "carnet",       label: t("navigation.carnetIdees"),    icone: "💡" },
            // Solveur Scrabble — 29/09/2026, demande de Joseph (jouer avec les
            // lettres et les mots). Libellé en dur, comme "Mes audits".
            { id: "scrabble",     label: "Jeux de mots",                  icone: "🔤" },
            // Pauses bien-être — 24/10/2026, idée de Joseph : rappel discret de bouger quand on écrit longtemps.
            { id: "pause",        label: "Pauses bien-être",              icone: "🧘" },
            // Précision "(CursEdit)" ajoutée le 22/08/2026 : cet onglet reste
            // visible même dans l'espace CursAudit (la navigation n'est pas
            // encore séparée par espace), et affiche exclusivement les
            // paliers d'abonnement CursEdit — source de malentendu signalée
            // par l'auteur du projet, CursAudit se facturant à l'acte et
            // n'ayant pas encore son propre panneau tarifaire dans l'app.
            { id: "tarification", label: t("navigation.tarification") + (espaceActif === "cursaudit" ? " (CursEdit)" : ""), icone: "💳" },
            { id: "cursaudit",     label: t("navigation.cursaudit", "CursAudit"), icone: "🔎" },
            // "Mes audits" — 22/08/2026, même logique que "Mes projets" du
            // 28/07 : l'écran de résultat existait (CursAuditListe.jsx /
            // CursAuditDetail.jsx) mais avait besoin d'un point d'entrée
            // dans la navigation.
            { id: "mesaudits",     label: "Mes audits",                          icone: "📋" },
            // Administration (codes promo) — 16/08/2026 : le composant existait
            // depuis 60804-03 mais n'avait jamais été relié à la navigation.
            // Visible seulement pour le compte propriétaire ; ce n'est qu'une
            // commodité d'affichage, la vraie vérification est refaite côté
            // serveur (admin-codes-promo) à chaque action.
            ...(user.email === "joseph.pioggia@gmail.com"
              ? [
                  { id: "administration", label: "Administration", icone: "⚙️" },
                  { id: "supervision", label: "Supervision", icone: "🛡️" },
                  { id: "journal-erreurs", label: "Journal des erreurs", icone: "🪵" },
                  { id: "usage-voix", label: "Usage voix", icone: "🔊" },
                  { id: "usage-ia", label: "Usage IA", icone: "📊" },
                ]
              : []),
          ].map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (item.id === "editeur" && projetActif && nœudActif) {
                  setVue("editeur");
                } else if (item.id === "editeur" && projetActif) {
                  setVue("projet");
                } else if (item.id === "editeur") {
                  // 22/08/2026 — sans projet actif (notamment en arrivant
                  // depuis l'espace CursAudit), aucune des deux conditions
                  // ci-dessus ne matchait et le clic ne faisait STRICTEMENT
                  // rien — signalé par l'auteur du projet comme "l'accès à
                  // éditeur n'est pas possible". "Mes projets" est le seul
                  // point d'entrée qui a du sens ici : la vérification
                  // d'abonnement elle-même n'existe nulle part côté client
                  // aujourd'hui (seul le quota IA est vérifié, côté
                  // serveur, dans claude-prox), donc rediriger vers
                  // Tarification sans savoir si l'abonnement est actif
                  // serait une fausse alerte pour un abonné réel.
                  setVue(projets.length > 0 ? "liste" : "nouveau");
                } else {
                  setVue(item.id);
                  if (item.id !== "projet") setProjetActifId(null);
                }
              }}
              style={navItemStyle(
                (vue === item.id) ||
                (item.id === "editeur" && (vue === "projet" || vue === "editeur"))
              )}
            >
              <span style={{ fontSize: 14 }}>{item.icone}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        <div style={{ height: 0.5, background: "var(--border)", margin: "4px 12px" }} />

        {/* Projets actifs avec barres de progression */}
        <div style={{ padding: "8px 12px", flex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={sectionLabelStyle}>{t("sidebarProjets.titre")}</div>
            <button
              onClick={() => setVue("nouveau")}
              style={{
                fontSize: 12, fontWeight: 600, color: "#fff",
                background: "#7F77DD", border: "none", borderRadius: 8,
                padding: "6px 14px", cursor: "pointer", fontFamily: "inherit",
                boxShadow: "0 1px 4px rgba(127,119,221,0.4)",
              }}
              title={t("sidebarProjets.nouveauTitre")}
            >{t("sidebarProjets.nouveau")}</button>
          </div>
          {projets.length === 0 && (
            <div style={{ fontSize: 12, color: "var(--texte-tertiaire)", padding: "8px 4px" }}>
              {t("sidebarProjets.aucun")}
            </div>
          )}
          {projets.map((p) => {
            const mots = totalMotsProjet(p.structure);
            const pct = Math.min(100, Math.round((mots / (p.objectifMots || 1)) * 100));
            const actif = projetActifId === p.id;
            return (
              <div key={p.id} style={{ marginBottom: 8 }}>
                <div
                  onClick={() => { setProjetActifId(p.id); setVue("projet"); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "6px 8px", borderRadius: 8, cursor: "pointer",
                    background: actif ? `${p.couleur}15` : "transparent",
                    borderLeft: actif ? `2px solid ${p.couleur}` : "2px solid transparent",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: p.couleur, flexShrink: 0 }} />
                  <span style={{
                    fontSize: 12, flex: 1, fontWeight: actif ? 500 : 400,
                    color: actif ? "var(--texte-primaire)" : "var(--texte-secondaire)",
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  }}>{p.titre}</span>
                  <span style={{ fontSize: 10, color: actif ? p.couleur : "var(--texte-tertiaire)", fontWeight: actif ? 500 : 400 }}>{pct}%</span>
                </div>
                <div style={{ margin: "3px 8px 0 30px", height: 3, background: "var(--border)", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: p.couleur, borderRadius: 4, transition: "width 0.4s" }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bibliothèque stats */}
        <div style={{ padding: "8px 12px 16px", borderTop: "0.5px solid var(--border)" }}>
          <div style={sectionLabelStyle}>{t("sidebarBibliotheque.titre")}</div>
          {[
            { label: t("sidebarBibliotheque.enCoursLecture"), icone: "📖", onClick: () => setVue("bibliotheque") },
            { label: t("sidebarBibliotheque.citations"),      icone: "❝",  onClick: () => setVue("bibliotheque") },
            { label: t("sidebarBibliotheque.carnetIdees"),    icone: "💡", onClick: () => setVue("carnet") },
          ].map((item) => (
            <div key={item.label}
              onClick={item.onClick}
              style={{ ...navItemStyle(false), fontSize: 12, cursor: "pointer" }}
            >
              <span>{item.icone}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        {/* Compte et aide — mobile seulement (30/09/2026) : repris de la barre du haut, trop large
            pour un téléphone. Mêmes actions que sur ordinateur. */}
        {estMobile && (
          <div style={{ padding: "8px 12px 16px", borderTop: "0.5px solid var(--border)" }}>
            <div style={sectionLabelStyle}>Compte et aide</div>
            <div style={{ fontSize: 11, color: "var(--texte-tertiaire)", padding: "2px 8px 6px", wordBreak: "break-all" }}>
              {user.email}
              {!chargement && <div>{t("mots", { count: totalMots })} · {t("projets", { count: projets.length })}</div>}
            </div>
            {[
              { label: t("aide.bouton"), icone: "❓", onClick: () => setAideOuverte(true) },
              { label: "Mode d'emploi", icone: "📖", onClick: () => setVue("mode-emploi") },
              { label: "Légal", icone: "⚖️", onClick: () => setVue("mentions") },
              { label: t("deconnexion"), icone: "⏻", onClick: déconnecter },
            ].map((item) => (
              <div key={item.label} onClick={() => { setMenuMobileOuvert(false); item.onClick(); }}
                style={{ ...navItemStyle(false), fontSize: 12, cursor: "pointer" }}>
                <span>{item.icone}</span>
                <span>{item.label}</span>
              </div>
            ))}
            <div style={{ padding: "8px 8px 0" }}><InstallerCursus compact libelle="📲 Installer Cursus" /></div>
          </div>
        )}
      </div>

      {/* ── Zone principale ── */}
      <div style={{ overflow: "hidden", display: "flex", flexDirection: "column", minWidth: 0 }}>

        {/* Vue : tableau de bord */}
        {vue === "tableau" && (
          <TableauDeBord
            projets={projets}
            onOuvrirProjet={(id) => { setProjetActifId(id); setVue("projet"); }}
          />
        )}

        {/* Vue : carnet d'idées */}
        {vue === "carnet" && (
          <CarnetIdees projets={projets} />
        )}

        {/* Vue : solveur Scrabble (29/09/2026) */}
        {vue === "scrabble" && <SalleDesJeux jeuInitial={jeuParLien} />}

        {/* Vue : pauses bien-être (24/10/2026) */}
        {vue === "pause" && <PagePauseBouger />}

        {/* Vue : bibliothèque */}
        {vue === "bibliotheque" && (
          <Bibliotheque projets={projets} estMobile={estMobile} />
        )}

        {/* Pages légales (15/09/2026) — accessibles aussi une fois connecté,
            voir le bouton "Légal" plus haut. Voir aussi PageConnexion
            (src/lib/auth.jsx) pour l'accès sans connexion. */}
        {vue === "mentions" && <MentionsLegales onRetour={() => setVue("tableau")} onNaviguer={setVue} />}
        {vue === "cgv" && <CGV onRetour={() => setVue("tableau")} onNaviguer={setVue} />}
        {vue === "confidentialite" && <PolitiqueConfidentialite onRetour={() => setVue("tableau")} onNaviguer={setVue} />}

        {/* Mode d'emploi (24/09/2026, liste d'attente #3) — même principe
            que les pages légales ci-dessus, mais pas de navigation croisée
            entre les deux (contenus indépendants). */}
        {vue === "mode-emploi" && <ModeEmploi onRetour={() => setVue("tableau")} />}

        {/* Vue : tarification */}
        {vue === "tarification" && (
          <div style={{ flex: 1, overflowY: "auto" }}>
            {/* 22/08/2026 — clarification demandée : cette page n'affiche
                que les paliers d'abonnement CursEdit, mais l'onglet reste
                visible même depuis l'espace CursAudit, qui se facture
                différemment (à l'acte). Ligne informationnelle plutôt que
                de masquer l'onglet, pour ne pas bloquer un abonné CursEdit
                qui y accéderait légitimement depuis l'espace CursAudit. */}
            <div style={{
              background: "#EEF0FB", borderBottom: "0.5px solid var(--border)",
              padding: "10px 24px", fontSize: 12.5, color: "var(--texte-secondaire)",
              display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
            }}>
              <span>
                Cette page concerne l'abonnement <strong>CursEdit</strong> (paliers mensuels).
                {" "}<strong>CursAudit</strong> se facture à l'acte, par audit, indépendamment de cet abonnement.
              </span>
              <button onClick={() => setVue("cursaudit")} style={{
                flexShrink: 0, fontSize: 12, color: "#1D9E75", background: "none",
                border: "0.5px solid #1D9E75", borderRadius: 6, padding: "4px 10px",
                cursor: "pointer", fontFamily: "inherit",
              }}>
                Voir CursAudit →
              </button>
            </div>
            <Tarification />
          </div>
        )}

        {/* Vue : CursAudit (référence 60816-01) */}
        {vue === "cursaudit" && <CursAudit onVoirAudits={() => setVue("mesaudits")} projets={projets} />}

        {/* Vue : Mes audits (liste, réf. 60816-01, suite, 22/08/2026) */}
        {vue === "mesaudits" && (
          <CursAuditListe
            onOuvrir={(id) => { setAuditActifId(id); setVue("auditdetail"); }}
            onNouveau={() => setVue("cursaudit")}
          />
        )}

        {/* Vue : détail d'un audit (résultat, réf. 60816-01, suite, 22/08/2026) */}
        {vue === "auditdetail" && auditActifId && (
          <CursAuditDetail auditId={auditActifId} onRetour={() => setVue("mesaudits")} onOuvrirÉditeur={ouvrirÉditeur} onProjetsChanged={chargerProjets} onOuvrirProjet={ouvrirProjet} />
        )}

        {/* Vue : Administration (codes promo) — réf. 60804-03, reliée le 16/08/2026 */}
        {vue === "administration" && user.email === "joseph.pioggia@gmail.com" && (
          <div style={{ flex: 1, overflowY: "auto" }}>
            <Administration />
          </div>
        )}

        {/* Vue : Supervision (audits CursAudit consentis) — réf. 60816-01, suite, 07/09/2026 */}
        {vue === "supervision" && user.email === "joseph.pioggia@gmail.com" && (
          <div style={{ flex: 1, overflowY: "auto" }}>
            <Supervision />
          </div>
        )}

        {/* Vue : Journal des erreurs — 01/10/2026 */}
        {vue === "journal-erreurs" && user.email === "joseph.pioggia@gmail.com" && (
          <JournalErreurs />
        )}

        {/* Vue : Usage voix — 17/10/2026, point 4 de l'audit de commercialisation */}
        {vue === "usage-voix" && user.email === "joseph.pioggia@gmail.com" && (
          <UsageVoix />
        )}

        {/* Vue : Usage IA mesuré — 15/11/2026 */}
        {vue === "usage-ia" && user.email === "joseph.pioggia@gmail.com" && (
          <UsageIA />
        )}

        {/* Vue : liste des projets */}
        {vue === "liste" && (
          <div style={{ padding: "28px 32px", flex: 1, overflowY: "auto" }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 24 }}>
              <div>
                <h1 style={{ fontSize: 22, fontWeight: 500, color: "var(--texte-primaire)", marginBottom: 4 }}>
                  {t("vues.mesProjets")}
                </h1>
                <p style={{ fontSize: 13, color: "var(--texte-tertiaire)" }}>
                  {dateAujourd(i18n.language)}
                </p>
              </div>
              <button onClick={() => setVue("nouveau")} style={btnPrimaryStyle("#7F77DD")}>
                {t("vues.nouveauProjetBtn")}
              </button>
            </div>
            {projets.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--texte-tertiaire)" }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>✍️</div>
                <div style={{ fontSize: 16, marginBottom: 8 }}>{t("vues.aucunProjetTitre")}</div>
                <button onClick={() => setVue("nouveau")} style={btnPrimaryStyle("#7F77DD")}>
                  {t("vues.creerPremierProjet")}
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
                {projets.map((p) => (
                  <CarteProjet key={p.id} projet={p} onOuvrir={ouvrirProjet} onSupprimer={supprimerProjet} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Vue : nouveau projet */}
        {vue === "nouveau" && (
          <div style={{ padding: "28px 32px", maxWidth: 560, overflowY: "auto" }}>
            <h1 style={{ fontSize: 22, fontWeight: 500, color: "var(--texte-primaire)", marginBottom: 24 }}>
              {t("formulaireProjet.titre")}
            </h1>
            {erreurCréationProjet && (
              <div style={{ background: "#FCEBEB", borderRadius: 7, padding: "10px 14px", fontSize: 13, color: "#A32D2D", marginBottom: 16 }}>
                {erreurCréationProjet}
              </div>
            )}
            <FormulaireProjet
              onCréer={créerProjet}
              onAnnuler={() => setVue(projets.length > 0 ? "tableau" : "liste")}
            />
          </div>
        )}

        {/* Vue : structure du projet (avec panneau éditeur+IA intégré) */}
        {vue === "projet" && projetActif && (
          <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
            {/* Barre d'actions projet — réorganisée 28/07/2026 à la demande
                de Joseph : tout ce qui EXPORTE regroupé à gauche (zones +
                format + bouton rouge), les ENTRÉES de contenu à droite
                (Incorporer en vert, Importer en bleu), et un code couleur
                stable par fonction — rouge = sortie, vert = incorporation,
                bleu = import — au lieu de la couleur du projet, qui variait
                d'un livre à l'autre et ne signifiait rien. */}
            <div style={{
              padding: "8px 16px", borderBottom: "0.5px solid #e5e5e5",
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
              // 09/11/2026 (retour de Joseph, GSM) : le groupe de droite (Incorporer, Importer, Questionnaire…) sortait de l'écran sans défilement
              // possible → la barre passe à la ligne ; chaque groupe peut aussi se couper sur plusieurs lignes.
              flexWrap: "wrap",
              background: "#fafafa",
            }}>
              {/* ── Groupe gauche : export ── Ordre validé sur maquette de
                  Joseph (28/07) : le bouton rouge D'ABORD, tout à gauche,
                  puis les cases de zones (boîte teintée rose pour signer
                  l'appartenance au même groupe), puis le format. */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0, maxWidth: "100%" }}>
              <button
                onClick={async () => {
                  setExportEnCours(true);
                  try {
                    const { data: stylesExport } = await stylesProjetAPI.lire(projetActif.id); // table absente → export inchangé
                    await exporterProjetWord(projetActif, formatExport, zonesExport, stylesExport || {});
                  } catch (err) {
                    journaliserErreur("App:exporterProjetWord", err.message, projetActif.id);
                    window.alert("Impossible de générer le fichier Word. Réessayez, ou contactez le support si le problème persiste.");
                  } finally {
                    setExportEnCours(false);
                  }
                }}
                disabled={exportEnCours}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: "#C0392B", color: "#fff",
                  border: "none", borderRadius: 8, padding: "6px 14px",
                  fontSize: 12, fontWeight: 500, cursor: exportEnCours ? "default" : "pointer",
                  fontFamily: "inherit", opacity: exportEnCours ? 0.6 : 1,
                }}
              >
                {exportEnCours ? "Génération…" : "📄 Exporter en Word"}
              </button>
              <button
                title="Fichier Word daté : avancées, mots par jour et par chapitre — sans le texte du livre"
                onClick={async () => {
                  setExportEnCours(true);
                  try {
                    await exporterDossierCreation(projetActif);
                  } catch (err) {
                    journaliserErreur("App:exporterDossierCreation", err.message, projetActif.id);
                    window.alert("Impossible de générer le dossier de création. Réessayez, ou contactez le support si le problème persiste.");
                  } finally {
                    setExportEnCours(false);
                  }
                }}
                disabled={exportEnCours}
                style={{
                  background: "#fff", color: "#C0392B", border: "0.5px solid #C0392B",
                  borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 500,
                  cursor: exportEnCours ? "default" : "pointer", fontFamily: "inherit",
                  opacity: exportEnCours ? 0.6 : 1,
                }}
              >
                🧾 Dossier de création
              </button>
              {/* Sélecteur des zones à inclure dans l'export Word — chantier
                  28/07/2026. "Un nœud exclu exclut tout ce qu'il contient."
                  Affiché seulement si le projet utilise réellement les
                  zones — sinon la barre reste identique à avant. */}
              {projetActifUtiliseZones && (
              <div
                title="Zones de visibilité incluses dans l'export Word. Un nœud exclu exclut tout ce qu'il contient."
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  fontSize: 11, color: "#777",
                  border: "0.5px solid #C0392B30", borderRadius: 8,
                  padding: "5px 10px", background: "#C0392B0D",
                }}
              >
                <span style={{ color: "#999" }}>Exporter :</span>
                {Object.entries(ZONES_META).map(([clé, z]) => (
                  <label key={clé} style={{ display: "flex", alignItems: "center", gap: 3, cursor: "pointer", color: zonesExport.includes(clé) ? (z.couleur || "#555") : "#bbb" }}>
                    <input
                      type="checkbox"
                      checked={zonesExport.includes(clé)}
                      onChange={() => basculerZoneExport(clé)}
                      style={{ cursor: "pointer", margin: 0 }}
                    />
                    {z.badge ? `${z.badge} ` : ""}{clé === "corps" ? "Corps" : z.label}
                  </label>
                ))}
              </div>
              )}
              <select
                value={formatExport}
                onChange={(e) => setFormatExport(e.target.value)}
                title="Format de page pour l'export Word"
                style={{
                  fontSize: 12, color: "#3B6D4F", background: "#EAF6EF",
                  border: "0.5px solid #9CCDB0", borderRadius: 8, padding: "6px 8px",
                  fontFamily: "inherit", cursor: "pointer",
                }}
              >
                {Object.entries(FORMATS_PAGE).map(([clé, f]) => (
                  <option key={clé} value={clé}>{f.label}</option>
                ))}
              </select>
              </div>

              {/* ── Groupe droit : entrées de contenu + suppression ── */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 }}>
              <button
                onClick={() => setIncorporerOuvert(true)}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: "#2AA7B8", color: "#fff",
                  border: "none", borderRadius: 8, padding: "6px 14px",
                  fontSize: 12, fontWeight: 500, cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📥 Incorporer de la matière
              </button>
              <button
                onClick={() => setImportOuvert(true)}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: "#2F6FDE", color: "#fff",
                  border: "none", borderRadius: 8, padding: "6px 14px",
                  fontSize: 12, fontWeight: 500, cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                {t("vues.importerWord")}
              </button>
              {/* Accès permanent au questionnaire d'intention — ajouté
                  02/08/2026, à la demande de Joseph. Jusqu'ici, il n'était
                  accessible qu'automatiquement (à la création d'un projet,
                  ou en rappel tant qu'il n'était pas complet) : aucun moyen
                  d'y revenir volontairement, ni de consulter/ajuster des
                  réponses déjà données. Réutilise `rappelIntentionPour` —
                  ouvrir le questionnaire, qu'il soit complet ou non. */}
              <button
                onClick={() => setRappelIntentionPour(projetActif.id)}
                title="Consulter ou compléter le questionnaire d'intention (ligne de conduite du co-pilote IA)"
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: "#fff", color: "#534AB7",
                  border: "0.5px solid #7F77DD50", borderRadius: 8, padding: "6px 14px",
                  fontSize: 12, fontWeight: 500, cursor: "pointer",
                  fontFamily: "inherit", whiteSpace: "nowrap",
                }}
              >
                🧭 Questionnaire de démarrage
              </button>
              {/* Suppression du projet — ajouté 28/07/2026, AGRANDI le même
                  jour suite au retour de Joseph ("le bouton est vraiment
                  trop petit, je ne l'avais pas vu") : l'icône seule à 12px
                  sur fond blanc était quasi invisible dans la barre. Passage
                  à un bouton plein (fond rouge), icône plus grande, texte
                  explicite "Supprimer le projet" — même gabarit que les
                  autres boutons de la barre, plus de doute possible. */}
              <button
                onClick={() => supprimerProjet(projetActif.id)}
                title="Supprimer définitivement ce projet et tout son contenu"
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  background: "#E24B4A", color: "#fff",
                  border: "none", borderRadius: 8, padding: "8px 16px",
                  fontSize: 13, fontWeight: 500, cursor: "pointer",
                  fontFamily: "inherit", whiteSpace: "nowrap",
                }}
              >
                <span style={{ fontSize: 16 }}>🗑</span> Supprimer le projet
              </button>
              </div>
            </div>
            <div style={{ flex: 1, overflow: "hidden" }}>
              <VueProjet
                projet={projetActif}
                onMàjStructure={màjStructure}
                onRetour={() => setVue("tableau")}
                onOuvrirÉditeur={ouvrirÉditeur}
                dernierNœudVisitéId={nœudActifId}
              />
            </div>
          </div>
        )}

        {/* Vue : éditeur riche + co-pilote IA — layout maquette */}
        {vue === "editeur" && projetActif && nœudActif && accèsCursEdit && !accèsCursEdit.peutLire && (
          // Accès CursEdit expiré (16/09/2026, CGV art. 6) — abonnement
          // annulé depuis plus de 3 mois, plus aucun accès, même en
          // lecture. Bloque avant l'éditeur plutôt qu'un verrou partiel.
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 14, color: "var(--texte-tertiaire)", padding: 32, textAlign: "center" }}>
            <div style={{ fontSize: 32 }}>🔒</div>
            <div style={{ fontSize: 14, maxWidth: 420 }}>
              L'accès à ce projet n'est plus disponible : la période de consultation de 3 mois après l'annulation de l'abonnement est passée. Réabonne-toi pour retrouver l'accès à tes textes.
            </div>
            <button onClick={() => setVue("tarification")} style={btnPrimaryStyle(projetActif.couleur)}>
              Voir les abonnements
            </button>
          </div>
        )}

        {vue === "editeur" && projetActif && nœudActif && !(accèsCursEdit && !accèsCursEdit.peutLire) && (
          <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
            {accèsCursEdit && !accèsCursEdit.peutÉcrire && (
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                background: "#FBE9E9", borderBottom: "0.5px solid var(--border)",
                padding: "8px 20px", fontSize: 12.5, color: "#A32D2D", flexShrink: 0,
              }}>
                <span>{accèsCursEdit.motif === "en_pause" ? "Abonnement en pause — lecture seule jusqu'à la reprise (rien n'est facturé pendant la pause)." : "Abonnement annulé — lecture seule (aucune modification possible) pendant 3 mois à compter de l'annulation."}</span>
                <button onClick={() => setVue("tarification")} style={{
                  flexShrink: 0, fontSize: 12, color: "#A32D2D", background: "none",
                  border: "0.5px solid #A32D2D", borderRadius: 6, padding: "4px 10px",
                  cursor: "pointer", fontFamily: "inherit",
                }}>
                  {accèsCursEdit.motif === "en_pause" ? "Gérer ma pause" : "Se réabonner"}
                </button>
              </div>
            )}
            {auditOrigineId && (
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                background: "#EEF0FB", borderBottom: "0.5px solid var(--border)",
                padding: "8px 20px", fontSize: 12.5, color: "var(--texte-secondaire)", flexShrink: 0,
              }}>
                <span>Ce chapitre a été créé à partir d'un rapport CursAudit.</span>
                <button onClick={rejoindreCursAudit} style={{
                  flexShrink: 0, fontSize: 12, color: "#1D9E75", background: "none",
                  border: "0.5px solid #1D9E75", borderRadius: 6, padding: "4px 10px",
                  cursor: "pointer", fontFamily: "inherit",
                }}>
                  ← Rejoindre CursAudit
                </button>
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: estMobile ? "minmax(0, 1fr)" : `minmax(0, 1fr) ${largeurPanneau}px`, flex: 1, overflow: "hidden", minWidth: 0 }}>
            {/* Éditeur central */}
            <Editeur
              nœud={nœudActif}
              projetCouleur={projetActif.couleur}
              projetTitre={projetActif.titre}
              typeProjet={projetActif.genre === "Roman / Témoignage" ? "fiction" : "non-fiction"}
              onSauvegarder={sauvegarderNœud}
              onTexteChange={màjTexteLocal}
              onSelectionChange={setTexteSélectionné}
              onRetour={() => setVue("projet")}
              enregistrerLecteurLignes={(f) => { lecteurLignesRef.current = f; }}
              structureProjet={projetActif.structure}
              onOuvrirNoeud={setNœudActifId}
              onEcrireAutreNoeud={écrireAutreNœud}
              onRenommerNoeud={renommerAutreNœud}
              lectureSeule={!!(accèsCursEdit && !accèsCursEdit.peutÉcrire)}
              voletReference={!estMobile && voletRefOuvert ? (
                <VolumeReference
                  structureProjet={projetActif.structure}
                  nœudActifId={nœudActif.id}
                  projetId={projetActif.id}
                  couleur={projetActif.couleur}
                  onFermer={() => setVoletRefOuvert(false)}
                  onAjouterTexte={ajouterTexteAuLivre}
                />
              ) : null}
            />
            {/* Panneau contextuel droit : Citations / IA / Idées */}
            {estMobile && !copiloteMobileOuvert && (
              <button onClick={() => setCopiloteMobileOuvert(true)} style={{
                position: "fixed", right: 12, bottom: 40, zIndex: 50,
                background: "#1D9E75", color: "#fff", border: "none", borderRadius: 24,
                padding: "11px 16px", fontSize: 14, fontWeight: 500, fontFamily: "inherit",
                boxShadow: "0 2px 10px rgba(0,0,0,0.3)", cursor: "pointer",
              }}>🤖 Co-pilote</button>
            )}
            <div style={estMobile ? {
              display: copiloteMobileOuvert ? "flex" : "none", flexDirection: "column",
              position: "fixed", left: 0, right: 0, bottom: 0, top: 48, zIndex: 60,
              minHeight: 0, overflow: "hidden", background: "#fafafa",
            } : {
              position: "relative",
              borderLeft: "0.5px solid #e5e5e5",
              display: "flex", flexDirection: "column",
              minHeight: 0,
              overflow: "hidden", background: "#fafafa",
            }}>
              {estMobile && (
                <button onClick={() => setCopiloteMobileOuvert(false)} style={{
                  flexShrink: 0, textAlign: "left", background: "#fff", border: "none",
                  borderBottom: "0.5px solid #e5e5e5", padding: "12px 16px", fontSize: 14,
                  color: "#1D9E75", fontFamily: "inherit", cursor: "pointer",
                }}>← Retour au texte</button>
              )}
              {/* Poignée de redimensionnement */}
              {!estMobile && <div
                onMouseDown={démarrerRedimensionnement}
                title="Glisser pour redimensionner le panneau"
                style={{
                  position: "absolute", left: -4, top: 0, bottom: 0, width: 8,
                  cursor: "col-resize", zIndex: 20,
                }}
              />}
              <CopiloteIA
                texteActif={nœudActif.texte || ""}
                texteSélectionné={texteSélectionné}
                lecteurLignes={lecteurLignesRef}
                typeProjet={projetActif.genre === "Roman / Témoignage" ? "fiction" : "non-fiction"}
                couleurProjet={projetActif.couleur}
                projetTitre={projetActif.titre}
                titreNœud={nœudActif.titre || ""}
                typeNœud={nœudActif.type || "chapitre"}
                titresEnfants={(nœudActif.enfants || []).map((e) => e.titre)}
                titrePartieParente={contexteHiérarchiqueActif.titrePartieParente}
                titresChapitresVoisins={contexteHiérarchiqueActif.titresChapitresVoisins}
                planDuLivre={planDuLivreActif.plan}
                chapitrePrécédent={planDuLivreActif.précédent}
                structureProjet={projetActif.structure}
                onOuvrirPassage={ouvrirPassage}
                langueProjet={projetActif.langue || "fr"}
                projetId={projetActif.id}
                nœudId={nœudActif.id}
                noteDeCadrage={noteDeCadrageActive}
                descriptionProjet={projetActif.description || ""}
              />
            </div>
            </div>
          </div>
        )}

        {/* Fallback : si éditeur demandé sans nœud sélectionné */}
        {vue === "editeur" && projetActif && !nœudActif && (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, color: "var(--texte-tertiaire)" }}>
            <div style={{ fontSize: 32 }}>📄</div>
            <div style={{ fontSize: 14 }}>{t("vues.selectionnerChapitre")}</div>
            <button onClick={() => setVue("projet")} style={btnPrimaryStyle(projetActif.couleur)}>
              {t("vues.voirStructure")}
            </button>
          </div>
        )}
      </div>

      {/* Rappel « bouger » (24/10/2026) : minuteur discret + bandeau + séance guidée, monté une fois pour toute l'app connectée */}
      <PauseBouger />

      {/* Centre d'aide — accessible depuis n'importe quel écran */}
      {aideOuverte && (
        <BarriereErreur nom="QuestionRapide" onFermer={() => setAideOuverte(false)}>
          <QuestionRapide mobile={estMobile} onFermer={() => setAideOuverte(false)} onAide={() => { setAideOuverte(false); setCentreAideOuvert(true); }} />
        </BarriereErreur>
      )}
      {centreAideOuvert && (
        <BarriereErreur nom="AideFAQ" onFermer={() => setCentreAideOuvert(false)}>
          <AideFAQ
            estAdmin={user?.email === "joseph.pioggia@gmail.com"}
            onFermer={() => setCentreAideOuvert(false)}
            onVoirModeEmploi={() => { setCentreAideOuvert(false); setVue("mode-emploi"); }}
          />
        </BarriereErreur>
      )}

      {/* Modal import Word */}
      {importOuvert && projetActif && (
        <ImportDocx
          projet={projetActif}
          nœudsExistants={(() => {
            const flat = [];
            const aplatir = (noeuds) => noeuds.forEach(n => { flat.push(n); if (n.enfants?.length) aplatir(n.enfants); });
            aplatir(projetActif.structure || []);
            return flat;
          })()}
          onTerminé={() => {
            setImportOuvert(false);
            nœudsAPI.listerParProjet(projetActif.id).then(({ data }) => {
              if (data) {
                setProjets(prev => prev.map(p =>
                  p.id === projetActif.id ? { ...p, structure: construireArbre(data) } : p
                ));
              }
            });
          }}
          onFermer={() => setImportOuvert(false)}
        />
      )}

      {/* Modal Incorporer de la matière — même mécanisme de rafraîchissement que ImportDocx ci-dessus */}
      {incorporerOuvert && projetActif && (
        <IncorporerMatiere
          projet={projetActif}
          onStructureChangée={() => {
            // Rafraîchit la structure du projet dans App.jsx SANS fermer la
            // fenêtre — pour que la vue "Structure du manuscrit" en arrière-plan
            // reste à jour au fil des insertions/annulations, sans interrompre
            // le travail en cours dans la fenêtre Incorporer de la matière.
            nœudsAPI.listerParProjet(projetActif.id).then(({ data }) => {
              if (data) {
                setProjets(prev => prev.map(p =>
                  p.id === projetActif.id ? { ...p, structure: construireArbre(data) } : p
                ));
              }
            });
          }}
          onFermer={() => {
            setIncorporerOuvert(false);
            nœudsAPI.listerParProjet(projetActif.id).then(({ data }) => {
              if (data) {
                setProjets(prev => prev.map(p =>
                  p.id === projetActif.id ? { ...p, structure: construireArbre(data) } : p
                ));
              }
            });
          }}
        />
      )}

      {/* Modale de confirmation de suppression de projet — ajoutée 28/07/2026
          en remplacement de window.confirm, pour permettre la mise en garde
          en rouge demandée par Joseph. Double sécurité : le bouton rouge
          final ne devient cliquable qu'après avoir coché explicitement la
          case de confirmation — un clic accidentel sur la modale elle-même
          ne peut donc jamais déclencher la suppression. */}
      {confirmationSuppression && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", borderRadius: 16, width: 480, boxShadow: "0 24px 80px rgba(0,0,0,0.2)", overflow: "hidden" }}>
            <div style={{ padding: "24px 28px 8px" }}>
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>
                Supprimer « {confirmationSuppression.titre} » ?
              </div>
              <div style={{ fontSize: 12, color: "#999", marginBottom: 16 }}>
                {confirmationSuppression.mots.toLocaleString("fr-FR")} mots dans ce projet
              </div>

              {/* La mise en garde — en rouge, but demandé par Joseph */}
              <div style={{
                background: "#FCEBEB", border: "0.5px solid #E24B4A40", borderRadius: 10,
                padding: "14px 16px", marginBottom: 16,
              }}>
                <div style={{ color: "#A32D2D", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  ⚠️ Action définitive et irréversible
                </div>
                <div style={{ color: "#A32D2D", fontSize: 13, lineHeight: 1.5 }}>
                  Seront perdus : tous les chapitres et leur texte, l'historique
                  de versions (lui aussi supprimé en cascade), les réponses au
                  questionnaire, les zones de visibilité et les notes de bas de
                  page. Un réimport Word ultérieur ne restaurera que le texte
                  brut — rien d'autre.
                </div>
              </div>

              <div style={{ fontSize: 12, color: "#999", marginBottom: 16 }}>
                Pour un livre terminé plutôt qu'à supprimer, le statut « Terminé »
                (menu du projet) conserve tout sans l'effacer.
              </div>

              <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "#333", cursor: "pointer", marginBottom: 20 }}>
                <input
                  type="checkbox"
                  checked={confirmationSuppression.caseCochée}
                  onChange={(e) => setConfirmationSuppression((c) => ({ ...c, caseCochée: e.target.checked }))}
                  style={{ marginTop: 2, cursor: "pointer" }}
                />
                Je comprends que cette suppression est définitive et ne peut pas être annulée.
              </label>
            </div>

            <div style={{ padding: "16px 28px", borderTop: "0.5px solid #e5e5e5", display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                onClick={() => setConfirmationSuppression(null)}
                style={{ background: "transparent", border: "0.5px solid #e5e5e5", borderRadius: 8, padding: "8px 18px", fontSize: 13, color: "#555", cursor: "pointer", fontFamily: "inherit" }}
              >
                Annuler
              </button>
              <button
                onClick={confirmerSuppressionProjet}
                disabled={!confirmationSuppression.caseCochée}
                style={{
                  background: confirmationSuppression.caseCochée ? "#E24B4A" : "#F0B8B6",
                  color: "#fff", border: "none", borderRadius: 8, padding: "8px 20px",
                  fontSize: 13, fontWeight: 500, fontFamily: "inherit",
                  cursor: confirmationSuppression.caseCochée ? "pointer" : "not-allowed",
                }}
              >
                🗑 Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal questionnaire d'intention — affiché obligatoirement après création d'un projet */}
      {projetVenantDêtreCréé && (
        <QuestionnaireIntention
          projetId={projetVenantDêtreCréé.id}
          projetTitre={projetVenantDêtreCréé.titre}
          onTerminé={() => { rappelRefusé.current.add(projetVenantDêtreCréé.id); setProjetVenantDêtreCréé(null); }}
          onFermer={() => { rappelRefusé.current.add(projetVenantDêtreCréé.id); setProjetVenantDêtreCréé(null); }}
        />
      )}

      {/* Rappel persistant — le cap du projet n'est pas suffisamment rempli.
          Réapparaît à chaque ouverture du projet tant que les champs essentiels manquent. */}
      {rappelIntentionPour && !projetVenantDêtreCréé && (
        <QuestionnaireIntention
          projetId={rappelIntentionPour}
          projetTitre={projets.find((p) => p.id === rappelIntentionPour)?.titre || ""}
          onTerminé={() => { rappelRefusé.current.add(rappelIntentionPour); setRappelIntentionPour(null); }}
          onFermer={() => { rappelRefusé.current.add(rappelIntentionPour); setRappelIntentionPour(null); }}
        />
      )}
    </div>
  );
}

const sectionLabelStyle = {
  fontSize: 10, fontWeight: 500,
  color: "var(--texte-tertiaire)",
  letterSpacing: "0.07em", textTransform: "uppercase",
  marginBottom: 6, padding: "0 4px",
};

const navItemStyle = (actif) => ({
  display: "flex", alignItems: "center", gap: 8,
  padding: "6px 8px", borderRadius: 8, cursor: "pointer",
  fontSize: 13,
  color: actif ? "var(--texte-primaire)" : "var(--texte-secondaire)",
  fontWeight: actif ? 500 : 400,
  background: actif ? "var(--surface)" : "transparent",
  marginBottom: 2,
});

/**
 * NOTE POUR JOSEPH — GENRES / STATUTS non traduits (rappel, mis à jour 05/07) :
 *
 * `GENRES` (désormais les 10 catégories + couleurs associées, cf. GENRE_COULEURS)
 * et `STATUTS` sont utilisés à deux endroits différents :
 *   1. Comme libellés affichés dans les formulaires et badges
 *   2. Comme valeurs de comparaison logique (ex. la ligne qui détermine
 *      typeProjet="fiction" compare projetActif.genre à "Roman / Témoignage")
 *
 * Les traduire changerait la valeur stockée en base (`projets.genre`,
 * `projets.statut`) pour les nouveaux projets créés en anglais, cassant
 * silencieusement toute logique qui compare cette valeur à une chaîne
 * française codée en dur (comme la ligne CopiloteIA plus haut).
 *
 * MIGRATION DE DONNÉES À PRÉVOIR : les projets déjà créés avec l'ancienne
 * liste ("Roman", "Non-fiction", "Essai", "Biographie"...) ont une valeur
 * `genre` qui ne correspond plus à aucune entrée du nouveau menu déroulant.
 * Ça n'empêche pas l'affichage (le badge montre la valeur stockée telle
 * quelle), mais rouvrir le formulaire d'un vieux projet affichera un genre
 * vide ou incohérent tant qu'il n'aura pas été réassigné manuellement.
 *
 * Recommandation, au moment de basculer l'anglais en production :
 *   - Introduire un code stable ("methode", "psychologie"...) stocké en base
 *   - Un mapping code → libellé traduit pour l'affichage uniquement
 *   - Remplacer les comparaisons directes sur le libellé français par des
 *     comparaisons sur le code stable
 * Non urgent tant que l'interface reste 100% française.
 */

