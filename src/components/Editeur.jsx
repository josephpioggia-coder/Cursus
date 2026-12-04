/**
 * ATELIER D'ÉCRIVAIN — Module 2 : Éditeur
 *
 * Dépendances à installer :
 *   npm install @tiptap/react @tiptap/pm @tiptap/starter-kit
 *               @tiptap/extension-typography @tiptap/extension-placeholder
 *               @tiptap/extension-character-count @tiptap/extension-underline
 *               @tiptap/extension-text-align @tiptap/extension-highlight
 *               @tiptap/extension-footnotes
 *
 * Fonctionnalités :
 *   - Éditeur riche TipTap (gras, italique, titres, listes, citations, notes)
 *   - Mode focus (plein écran, tout masqué sauf le texte)
 *   - Mode structure (sidebar arborescence visible)
 *   - Triple objectif : journalier / session (minuterie) / chapitre
 *   - Sauvegarde automatique toutes les 30s + indicateur d'état
 *   - Historique de versions PERMANENT et daté, par nœud (voir MODIF 21/07)
 *   - Statistiques de session : mots, durée, rythme
 *
 * Correctif 16/07/2026 : ajout de minHeight:0 sur les conteneurs flex
 * imbriqués (Zone centrale + Zone d'écriture) — sans ça, un texte long
 * fait grandir l'éditeur au-delà de sa cellule de grille, et c'est toute
 * la page qui se met à défiler au lieu du texte seul, entraînant le
 * panneau Co-pilote IA avec elle (symptôme observé : les deux panneaux
 * semblent défiler ensemble).
 *
 * MODIF 21/07/2026 — Historique de versions permanent : l'historique
 * n'était auparavant stocké que dans un useState local, perdu à chaque
 * rechargement de page ou changement de chapitre. Il est désormais lu et
 * écrit dans la table Supabase `versions_noeuds` (créée le 21/07/2026).
 * Effet de bord bénéfique : ça corrige aussi une fuite silencieuse où
 * l'historique d'un chapitre pouvait rester affiché en ouvrant un autre
 * chapitre, faute de réinitialisation explicite au changement de nœud.
 */

import { abonnerReference, lireReference } from "../lib/voletReference.js";
import { texteFinal } from "../lib/suiviModifications.js";
import { useEditor, EditorContent, ReactNodeViewRenderer, NodeViewWrapper } from "@tiptap/react";
import { Node, mergeAttributes } from "@tiptap/core";
import { TextSelection, EditorState } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Typography from "@tiptap/extension-typography";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Color from "@tiptap/extension-color";
import TextStyle from "@tiptap/extension-text-style";
import Image from "@tiptap/extension-image";
import {
  PoliceEtTaille, Indice, Exposant, MiseEnFormeParagraphe, Tabulation, SautDePage,
  POLICES, TAILLES_PT, TAILLE_DEFAUT_PT, INTERLIGNES, taillePtDepuisCss, tailleVoisine, changerCasse, PAS_RETRAIT_CM,
} from "../lib/miseEnFormeEditeur.js";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabase.js";
import { journaliserErreur } from "../lib/journalErreurs.js";
import { noterUsageIA } from "../lib/usageIA.js";
import CorrectionRapide from "./CorrectionRapide.jsx";
import VerifierLeFond from "./VerifierLeFond.jsx";
import AvisSurLeFond from "./AvisSurLeFond.jsx";
import NettoyageMecanique from "./NettoyageMecanique.jsx";
import LirePhoto from "./LirePhoto.jsx";
import ProfilLisibilite from "./ProfilLisibilite.jsx";
import RubanEditeur from "./RubanEditeur.jsx";
import QuestionRapide from "./QuestionRapide.jsx";
import RechercheRemplacement from "./RechercheRemplacement.jsx";
import { RechercheDansTexte, occurrencesDansDoc, etatRecherche, majRecherche } from "../lib/rechercheEditeur.js";
import { aplatirStructure } from "../lib/rechercheTexte.js";
import EntetesPages from "./EntetesPages.jsx";
import StatistiquesTexte from "./StatistiquesTexte.jsx";
import { ecrireBrouillon, lireBrouillon, confirmerBrouillon, oublierBrouillon } from "../lib/brouillonLocal.js";
import GalerieStyles from "./GalerieStyles.jsx";
import { stylesProjetAPI, nœudsAPI } from "../lib/api.js";
import { cssDesStyles, margesReglees, nettoyerStyles } from "../lib/stylesProjet.js";
import IconeLoupe from "./IconeLoupe.jsx";
import { appliquerCodesVocaux, joindre as joindreDictée, CODES_VOCAUX, nettoyerCodesPerso } from "../lib/codesVocaux.js";
import { lire, arrêterLecture, basculerPause, soldeVoix, voixDisponible, VOIX_DISPONIBLES, VITESSES_DISPONIBLES } from "../lib/lectureVoix.js";

// ─── Utilitaires ────────────────────────────────────────────────────────────────

const compterMots = (html = "") => {
  const texte = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return texte === "" ? 0 : texte.split(" ").length;
};

// Ajouté 03/08/2026, à la demande de Joseph : "Depuis l'ouverture" comptait
// en mots, alors que c'est le nombre de CARACTÈRES produits qui a du sens
// pour juger si un passage tient dans les seuils d'analyse du co-pilote
// (qui raisonnent tous en caractères, pas en mots).
const compterCaractères = (html = "") => {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().length;
};

const formaterDurée = (secondes) => {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = secondes % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}min`;
  if (m > 0) return `${m}min ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
};

// Formate un horodatage de version : juste l'heure si c'est aujourd'hui,
// jour/mois + heure sinon — utile maintenant que l'historique est permanent
// et peut donc contenir des versions vieilles de plusieurs jours, pas
// seulement de la session en cours. Ajouté 21/07/2026, remplace l'ancienne
// fonction horodatage() qui ne gérait que "maintenant".
const formaterDateHeure = (isoString) => {
  const d = new Date(isoString);
  const heure = d.toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
  const estAujourdHui = d.toDateString() === new Date().toDateString();
  if (estAujourdHui) return heure;
  const jourMois = d.toLocaleDateString("fr-BE", { day: "2-digit", month: "2-digit" });
  return `${jourMois} ${heure}`;
};

// Calcule les numéros de LIGNE VISUELLES réelles (pas de paragraphe) —
// ajouté 24/07/2026. Pour chaque bloc de texte (paragraphe, titre,
// citation, item de liste…), mesure les rectangles de rendu réels du
// navigateur (Range.getClientRects()) pour retrouver où le texte revient
// effectivement à la ligne selon la largeur actuelle de la fenêtre — pas
// une approximation, la vraie disposition affichée à l'écran. Recalculé à
// chaque modification du texte et à chaque redimensionnement de fenêtre.
// `topWrapper` est la position de référence (le conteneur qui porte la
// numérotation), pour que chaque numéro soit positionné en absolu par
// rapport à lui, indépendamment du défilement de la page.
const BLOCS_DE_LIGNE = new Set(["P", "H1", "H2", "H3", "BLOCKQUOTE", "LI", "PRE"]);

// Formats de référence pour la largeur de colonne — mêmes dimensions que
// l'export Word (voir FORMATS_PAGE dans exportWord.js), converties en
// pixels (1 DXA = 1/1440 pouce = 96/1440 px). Dupliqué ici plutôt
// qu'importé pour ne pas faire dépendre l'éditeur de la librairie docx à
// chaque frappe. Ajouté 24/07/2026 : sans largeur FIXE liée à un vrai
// format cible, les numéros de ligne n'ont aucune valeur de référence
// stable — ils changeraient à chaque redimensionnement de la fenêtre.
const FORMATS_RÉFÉRENCE = {
  // margePx = marge de l'export Word (FORMATS_PAGE.margin, DXA → px) : sert à la « Vue page » (feuille + marges visibles).
  a4:     { label: "A4",               largeurPx: 602, hauteurPx: 931, margePx: 96 },
  a5:     { label: "A5",               largeurPx: 446, hauteurPx: 680, margePx: 57 },
  poche:  { label: "Poche",            largeurPx: 333, hauteurPx: 598, margePx: 41 },
  broche: { label: "Broché (6×9)",     largeurPx: 432, hauteurPx: 720, margePx: 72 },
};

// Règle graduée en cm au-dessus de la feuille (« Vue page », 28/10/2026), réglable comme celle de Word :
//  - bord des marges (gris/blanc) : glisser pour régler les marges gauche / droite de la PAGE ;
//  - ▽ du haut = retrait de première ligne ; △ du bas = retrait gauche du reste du paragraphe (le petit rectangle dessous
//    déplace les deux ensemble) ; △ à droite = retrait droit — ces trois repères valent pour le(s) paragraphe(s) du curseur ;
//  - clic sur la règle = nouveau taquet de tabulation du paragraphe (type choisi par le bouton à gauche : gauche, centre,
//    droit, décimal) ; glisser un taquet = le déplacer ; le tirer hors de la règle = le supprimer.
const PX_PAR_CM = 96 / 2.54;
const TYPES_TAQUET = ["l", "c", "r", "d"];
const NOM_TAQUET = { l: "Tabulation gauche", c: "Tabulation centrée", r: "Tabulation droite", d: "Tabulation décimale" };
function GlypheTaquet({ type, couleur = "#222" }) {
  const t = 1.5;
  const base = { position: "absolute", background: couleur };
  return (
    <span style={{ position: "relative", display: "inline-block", width: 9, height: 9 }}>
      <span style={{ ...base, left: type === "r" ? "auto" : type === "c" || type === "d" ? 3.5 : 1, right: type === "r" ? 1 : "auto", top: 0, width: t, height: 8 }} />
      <span style={{ ...base, bottom: 0, left: type === "l" ? 1 : type === "r" ? "auto" : 0, right: type === "r" ? 1 : "auto", width: type === "c" || type === "d" ? 9 : 7, height: t }} />
      {type === "d" && <span style={{ ...base, left: 6, top: 2, width: 2, height: 2, borderRadius: 1 }} />}
    </span>
  );
}
function RegleCm({ largeurPage, gauchePx, droitePx, retrait, editable, onChange }) {
  const refRegle = useRef(null);
  const [typeTaquet, setTypeTaquet] = useState("l");
  const total = largeurPage;
  const largeurTexte = total - gauchePx - droitePx;
  const { gauche: gaucheCm, premiere: premiereCm, droite: droiteCm, tabs } = retrait;
  const mm = (v) => Math.round(v * 10) / 10;
  const traits = [];
  for (let i = Math.ceil(-gauchePx / PX_PAR_CM * 2); i <= Math.floor((total - gauchePx) / PX_PAR_CM * 2); i++) {
    const x = gauchePx + (i / 2) * PX_PAR_CM;
    const entier = i % 2 === 0;
    traits.push(
      <div key={i} style={{ position: "absolute", left: x, bottom: 0, width: 1, height: entier ? 7 : 4, background: "#8a8a99" }}>
        {entier && i !== 0 && <span style={{ position: "absolute", bottom: 8, left: -8, width: 17, textAlign: "center", fontSize: 8.5, color: "#6b6b7a", fontFamily: "-apple-system, sans-serif" }}>{Math.abs(i / 2)}</span>}
      </div>
    );
  }
  // Glissement générique : `calc(ev)` → changement { … } envoyé pendant (fin = false) puis au relâchement (fin = true).
  const suivre = (e, calc) => {
    if (!editable) return;
    e.preventDefault(); e.stopPropagation();
    const bord = refRegle.current.getBoundingClientRect();
    const cible = e.currentTarget;
    try { cible.setPointerCapture(e.pointerId); } catch { /* sans capture */ }
    const lire = (ev) => calc(ev.clientX - bord.left, ev.clientY - bord.top);
    const bouge = (ev) => onChange(lire(ev), false);
    const fin = (ev) => { cible.removeEventListener("pointermove", bouge); cible.removeEventListener("pointerup", fin); cible.removeEventListener("pointercancel", fin); onChange(lire(ev), true); };
    cible.addEventListener("pointermove", bouge); cible.addEventListener("pointerup", fin); cible.addEventListener("pointercancel", fin);
  };
  const cmDepuis = (x) => (x - gauchePx) / PX_PAR_CM;
  const maxTexteCm = largeurTexte / PX_PAR_CM;
  const bornes = (v, a, b) => Math.min(Math.max(v, a), b);
  const ancre = { position: "absolute", touchAction: "none", pointerEvents: editable ? "auto" : "none" };

  const marge = (cote) => (e) => suivre(e, (x) => cote === "gauche"
    ? { margeGauche: mm(bornes(x, 0.5 * PX_PAR_CM, total - droitePx - 3 * PX_PAR_CM) / PX_PAR_CM) }
    : { margeDroite: mm(bornes(total - x, 0.5 * PX_PAR_CM, total - gauchePx - 3 * PX_PAR_CM) / PX_PAR_CM) });
  const premiereLigne = (e) => suivre(e, (x) => ({ premiere: mm(bornes(cmDepuis(x), 0, maxTexteCm - 1) - gaucheCm) }));
  const gaucheSeul = (e) => { const absolu = gaucheCm + premiereCm; suivre(e, (x) => { const g = mm(bornes(cmDepuis(x), 0, maxTexteCm - 3)); return { gauche: g, premiere: mm(absolu - g) }; }); };
  const gaucheEnsemble = (e) => suivre(e, (x) => ({ gauche: mm(bornes(cmDepuis(x), 0, maxTexteCm - 3)) }));
  const droit = (e) => suivre(e, (x) => ({ droite: mm(bornes((total - droitePx - x) / PX_PAR_CM, 0, maxTexteCm - 3)) }));
  const deplacerTaquet = (i) => (e) => suivre(e, (x, y) => {
    const autres = (tabs || []).filter((_, k) => k !== i);
    if (y < -16 || y > 34) return { tabs: autres }; // tiré hors de la règle : supprimé
    const pos = mm(bornes(cmDepuis(x), 0.1, maxTexteCm));
    return { tabs: [...autres, { pos, type: tabs[i].type }].sort((a, b) => a.pos - b.pos) };
  });
  const ajouterTaquet = (e) => {
    if (!editable || e.target !== e.currentTarget) return;
    const pos = mm(bornes(cmDepuis(e.clientX - refRegle.current.getBoundingClientRect().left), 0.1, maxTexteCm));
    if ((tabs || []).some((t) => Math.abs(t.pos - pos) < 0.2)) return;
    onChange({ tabs: [...(tabs || []), { pos, type: typeTaquet }].sort((a, b) => a.pos - b.pos) }, true);
  };
  const cm1 = (px) => (px / PX_PAR_CM).toFixed(1).replace(".", ",");
  const fleche = (couleur, versLeHaut) => ({ width: 0, height: 0, borderLeft: "5px solid transparent", borderRight: "5px solid transparent", [versLeHaut ? "borderBottom" : "borderTop"]: `7px solid ${couleur}` });
  return (
    <>
      {editable && (
        <button type="button" onClick={() => setTypeTaquet((t) => TYPES_TAQUET[(TYPES_TAQUET.indexOf(t) + 1) % TYPES_TAQUET.length])}
          title={`${NOM_TAQUET[typeTaquet]} — cliquer pour changer de type, puis cliquer sur la règle pour poser un taquet`}
          style={{ position: "absolute", top: -22, left: -24, width: 20, height: 18, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", border: "0.5px solid #d8d8d8", borderRadius: 3, cursor: "pointer" }}>
          <GlypheTaquet type={typeTaquet} />
        </button>
      )}
      <div ref={refRegle} onPointerDown={ajouterTaquet}
        title={`Marges : gauche ${cm1(gauchePx)} cm, droite ${cm1(droitePx)} cm — texte ${cm1(largeurTexte)} cm${editable ? ". Glissez les bords gris, les repères de retrait, ou cliquez pour poser une tabulation." : ""}`}
        style={{ position: "absolute", top: -22, left: 0, width: total, height: 18, userSelect: "none", background: "#fff", border: "0.5px solid #d8d8d8", boxSizing: "border-box", cursor: editable ? "crosshair" : "default" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: gauchePx, background: "#e3e1ea", pointerEvents: "none" }} />
        <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: droitePx, background: "#e3e1ea", pointerEvents: "none" }} />
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>{traits}</div>
        {/* bords des marges : zones de saisie de part et d'autre de la limite gris / blanc */}
        <div onPointerDown={marge("gauche")} title="Marge gauche (glisser)" style={{ ...ancre, left: gauchePx - 4, top: 0, width: 8, height: 18, cursor: "ew-resize" }} />
        <div onPointerDown={marge("droite")} title="Marge droite (glisser)" style={{ ...ancre, left: total - droitePx - 4, top: 0, width: 8, height: 18, cursor: "ew-resize" }} />
        {/* taquets de tabulation du paragraphe */}
        {(tabs || []).map((t, i) => (
          <div key={`${t.pos}${t.type}`} onPointerDown={deplacerTaquet(i)} title={`${NOM_TAQUET[t.type]} à ${String(t.pos).replace(".", ",")} cm — glisser pour déplacer, tirer hors de la règle pour supprimer`}
            style={{ ...ancre, left: gauchePx + t.pos * PX_PAR_CM - 5, bottom: 1, width: 10, height: 10, display: "flex", alignItems: "flex-end", justifyContent: "center", cursor: "ew-resize" }}>
            <GlypheTaquet type={t.type} />
          </div>
        ))}
        {/* retrait droit (△ à droite) */}
        <div onPointerDown={droit} title="Retrait droit du paragraphe"
          style={{ ...ancre, left: total - droitePx - droiteCm * PX_PAR_CM - 5, bottom: -1, cursor: "ew-resize", ...fleche("#555", true) }} />
        {/* retrait gauche du reste du paragraphe (△) + rectangle qui déplace les deux repères ensemble */}
        <div onPointerDown={gaucheSeul} title="Retrait gauche des lignes suivantes (retrait suspendu)"
          style={{ ...ancre, left: gauchePx + gaucheCm * PX_PAR_CM - 5, bottom: 5, cursor: "ew-resize", ...fleche("#555", true) }} />
        <div onPointerDown={gaucheEnsemble} title="Retrait gauche du paragraphe entier"
          style={{ ...ancre, left: gauchePx + gaucheCm * PX_PAR_CM - 4, bottom: -1, width: 9, height: 5, background: "#555", cursor: "ew-resize" }} />
        {/* retrait de première ligne (▽ en haut) */}
        <div onPointerDown={premiereLigne} title="Retrait de première ligne"
          style={{ ...ancre, left: gauchePx + (gaucheCm + premiereCm) * PX_PAR_CM - 5, top: -1, cursor: "ew-resize", ...fleche("#555", false) }} />
      </div>
    </>
  );
}

// Regroupe des positions verticales proches (à `seuil` pixels près) en une
// seule valeur — corrige un artefact du navigateur observé dans les listes
// à puces, où Range.getClientRects() peut renvoyer deux rectangles à
// quelques pixels d'écart pour UNE SEULE ligne visuelle réelle (autour de
// la puce). Un simple dédoublonnage par arrondi ne suffisait pas si l'écart
// dépassait 1px, provoquant des numéros de ligne superposés à l'écran.
// Corrigé 24/07/2026. Le seuil (8px) est largement inférieur à une vraie
// hauteur de ligne (~25-30px pour le corps de texte), donc deux vraies
// lignes distinctes ne sont jamais fusionnées à tort.
function regrouperPositionsProches(tops, seuil = 8) {
  const triés = [...tops].sort((a, b) => a - b);
  const résultat = [];
  for (const t of triés) {
    if (résultat.length === 0 || t - résultat[résultat.length - 1] > seuil) {
      résultat.push(t);
    }
  }
  return résultat;
}

function calculerNumérosDeLigne(éditeurDOM, topWrapper) {
  if (!éditeurDOM) return [];
  const lignes = [];

  const marcher = (élément) => {
    if (BLOCS_DE_LIGNE.has(élément.tagName)) {
      const range = document.createRange();
      range.selectNodeContents(élément);
      const rects = Array.from(range.getClientRects());
      let tops;
      if (rects.length === 0) {
        // Paragraphe vide : une seule "ligne" à la position du bloc lui-même.
        tops = [élément.getBoundingClientRect().top];
      } else {
        tops = regrouperPositionsProches(rects.map((r) => r.top));
      }
      tops.forEach((top) => lignes.push(top - topWrapper));
    } else if (élément.children?.length) {
      Array.from(élément.children).forEach(marcher);
    }
  };

  Array.from(éditeurDOM.children).forEach(marcher);
  return lignes.map((top, i) => ({ numéro: i + 1, top }));
}

// ─── Notes de bas de page (extension personnalisée) ──────────────────────────────
// Ajouté 24/07/2026. TipTap n'a pas d'extension officielle "notes de bas de
// page" ; celle-ci est construite sur mesure. Chaque note est un nœud
// inline atomique portant son texte en attribut. Le numéro affiché est
// recalculé à chaque rendu en comptant les notes précédentes dans le
// document — jamais stocké en dur, donc toujours juste même après
// suppression/déplacement d'une note antérieure.

function ComposantNote({ node, updateAttributes, deleteNode, editor, getPos }) {
  const [enÉdition, setEnÉdition] = useState(!node.attrs.texte);
  const [texteTemp, setTexteTemp] = useState(node.attrs.texte || "");

  const numéro = useMemo(() => {
    let n = 0, trouvé = false, résultat = 1;
    editor.state.doc.descendants((n2, pos) => {
      if (trouvé) return false;
      if (n2.type.name === "note") {
        n++;
        if (pos === getPos()) { résultat = n; trouvé = true; return false; }
      }
      return true;
    });
    return résultat;
  }, [editor.state.doc, getPos]);

  return (
    <NodeViewWrapper as="span" style={{ position: "relative", display: "inline" }}>
      <sup
        onClick={() => { setTexteTemp(node.attrs.texte || ""); setEnÉdition(true); }}
        contentEditable={false}
        style={{ color: "#7F77DD", cursor: "pointer", fontSize: 11, fontWeight: 600, padding: "0 1px", userSelect: "none" }}
        title={node.attrs.texte || "Cliquer pour rédiger la note"}
      >
        [{numéro}]
      </sup>
      {enÉdition && (
        <span contentEditable={false} style={{
          position: "absolute", top: "120%", left: 0, zIndex: 60,
          background: "#fff", border: "0.5px solid #ddd", borderRadius: 8,
          boxShadow: "0 4px 14px rgba(0,0,0,0.15)", padding: 8, width: 260,
        }}>
          <textarea
            autoFocus
            value={texteTemp}
            onChange={(e) => setTexteTemp(e.target.value)}
            placeholder="Texte de la note…"
            rows={3}
            style={{ width: "100%", fontSize: 12, fontFamily: "inherit", boxSizing: "border-box", border: "0.5px solid #ddd", borderRadius: 6, padding: 6, resize: "vertical" }}
          />
          <div style={{ display: "flex", gap: 6, marginTop: 6, justifyContent: "space-between" }}>
            <button onClick={() => { deleteNode(); setEnÉdition(false); }}
              style={{ fontSize: 11, color: "#E24B4A", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
              Supprimer
            </button>
            <button onClick={() => { updateAttributes({ texte: texteTemp }); setEnÉdition(false); }}
              style={{ fontSize: 11, color: "#fff", background: "#7F77DD", border: "none", borderRadius: 5, padding: "3px 12px", cursor: "pointer", fontFamily: "inherit" }}>
              OK
            </button>
          </div>
        </span>
      )}
    </NodeViewWrapper>
  );
}

const Note = Node.create({
  name: "note",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return { texte: { default: "" } };
  },
  parseHTML() {
    return [{ tag: "span[data-note]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-note": "true", "data-texte": node.attrs.texte || "" }), "[note]"];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ComposantNote);
  },
});

// ─── Styles globaux de l'éditeur (injectés une seule fois) ─────────────────────

const STYLES_EDITEUR = `
  .ProseMirror {
    outline: none;
    /* CORRECTIF TABLETTE 28/07/2026 : min-height abaissé de 400px à 240px.
       Sur la Tab S8, la hauteur de fenêtre utile est nettement plus faible
       que sur PC : les 400px réservés sous un chapitre de quelques lignes
       produisaient une grande zone blanche sans contenu ni utilité
       apparente (constaté sur l'avant-propos de 5 lignes). 240px suffisent
       à offrir une cible de clic confortable sous le texte. */
    min-height: 240px;
    font-size: 16px;
    line-height: 1.8;
    color: var(--editeur-texte, #1a1a1a);
    font-family: 'Georgia', 'Times New Roman', serif;
    caret-color: #7F77DD;
  }
  .ProseMirror p { margin: 0 0 1em; }
  .ProseMirror .recherche-occ { background: #FFE98A; border-radius: 2px; color: inherit; }
  .ProseMirror .recherche-occ-courante { background: #FF9F43; box-shadow: 0 0 0 1px #E07B00; }
  .ProseMirror h1 { font-size: 1.6em; font-weight: 500; margin: 1.4em 0 0.5em; line-height: 1.3; }
  .ProseMirror h2 { font-size: 1.3em; font-weight: 500; margin: 1.2em 0 0.4em; line-height: 1.3; }
  .ProseMirror h3 { font-size: 1.1em; font-weight: 500; margin: 1em 0 0.3em; line-height: 1.3; }
  .ProseMirror h4 { font-size: 1em; font-weight: 600; margin: 0.9em 0 0.3em; line-height: 1.3; }
  .ProseMirror h5 { font-size: 0.95em; font-weight: 600; margin: 0.8em 0 0.3em; line-height: 1.3; text-transform: uppercase; letter-spacing: 0.02em; }
  .ProseMirror h6 { font-size: 0.9em; font-weight: 600; margin: 0.8em 0 0.3em; line-height: 1.3; color: #666; font-style: italic; }
  .ProseMirror blockquote {
    border-left: 3px solid #7F77DD;
    margin: 1.2em 0;
    padding: 0.5em 0 0.5em 1.2em;
    color: #555;
    font-style: italic;
  }
  .ProseMirror ul, .ProseMirror ol { padding-left: 1.5em; margin: 0.8em 0; }
  .ProseMirror li { margin-bottom: 0.3em; }
  .ProseMirror code {
    background: #f0eefd;
    color: #534AB7;
    padding: 2px 5px;
    border-radius: 4px;
    font-size: 0.9em;
  }
  .ProseMirror pre {
    background: #f5f5f5;
    padding: 1em;
    border-radius: 8px;
    overflow-x: auto;
  }
  .ProseMirror .cursus-tab { display: inline-block; width: 1.27cm; height: 1em; vertical-align: baseline; }
  .ProseMirror mark { background: #faeeda; border-radius: 2px; padding: 0 2px; }
  .ProseMirror .saut-de-page { position: relative; display: flex; align-items: center; justify-content: center; gap: 8px; height: 26px; margin: 1em 0; cursor: pointer; user-select: none; }
  .ProseMirror .saut-de-page::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1.5px dashed #b9b4e8; }
  .ProseMirror .saut-de-page-etiquette, .ProseMirror .saut-de-page-croix { position: relative; background: #fff; color: #7F77DD; font: 600 10px/1.4 -apple-system, sans-serif; padding: 0 8px; letter-spacing: .04em; text-transform: uppercase; }
  .ProseMirror .saut-de-page-croix { border: 0.5px solid #b9b4e8; border-radius: 10px; padding: 1px 8px; cursor: pointer; font-size: 11px; }
  .ProseMirror .saut-de-page-croix:hover { background: #7F77DD; color: #fff; }
  .ProseMirror .saut-de-page.ProseMirror-selectednode::before { border-top-color: #7F77DD; }
  .ProseMirror hr { border: none; border-top: 1px solid #e5e5e5; margin: 2em 0; }
  .ProseMirror img { max-width: 100%; height: auto; border-radius: 6px; margin: 0.8em 0; display: block; }
  .ProseMirror img.ProseMirror-selectednode { outline: 2px solid #7F77DD; outline-offset: 2px; }
  .ProseMirror p.is-editor-empty:first-child::before {
    content: attr(data-placeholder);
    color: #bbb;
    pointer-events: none;
    float: left;
    height: 0;
  }
  /* Mode focus */
  .mode-focus .ProseMirror {
    font-size: 18px;
    line-height: 2;
  }
`;

// ─── Composant : Bouton de barre d'outils ────────────────────────────────────────

function BoutonOutil({ actif, désactivé, onClick, titre, children, grand }) {
  return (
    <button
      onMouseDown={(e) => e.preventDefault()} /* garde le clavier ouvert et la sélection */
      onClick={onClick}
      disabled={désactivé}
      title={titre}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        width: grand ? 38 : 28, height: grand ? 34 : 28, borderRadius: 6,
        border: "none", cursor: désactivé ? "default" : "pointer",
        background: actif ? "#EEEDFE" : "transparent",
        color: actif ? "#534AB7" : désactivé ? "#ccc" : "#555",
        fontSize: grand ? 20 : 13, fontWeight: actif ? 600 : 400,
        fontFamily: "inherit", transition: "all 0.1s",
      }}
      onMouseEnter={(e) => { if (!actif && !désactivé) e.currentTarget.style.background = "#f5f5f5"; }}
      onMouseLeave={(e) => { if (!actif) e.currentTarget.style.background = "transparent"; }}
    >
      {children}
    </button>
  );
}

// ─── Composant : Dictée vocale (60805-xx, ajouté 06/08/2026) ─────────────────────
// Micro → enregistrement → transcription via la fonction Edge
// `transcrire-audio` (OpenAI) → relecture obligatoire dans un champ éditable
// → insertion dans l'éditeur seulement après validation explicite. La
// transcription brute n'est jamais injectée automatiquement (voir
// docs/fonctionnalite-dictee-vocale.md) : sur un texte dicté à voix haute,
// une erreur de reconnaissance non relue serait bien plus difficile à
// repérer qu'une faute de frappe.

// Dictée (24/10/2026) — « Audio file might be corrupted or unsupported » : les
// enregistrements MediaRecorder (webm/opus sans durée dans l'en-tête, ou mp4
// selon le navigateur) sont parfois refusés par l'API de transcription, et le
// blob était de toute façon étiqueté « audio/webm » quel que soit son vrai format.
// On le convertit donc en WAV mono 16 kHz (lisible partout) ; si le décodage
// échoue, on envoie l'original avec sa VRAIE extension.
async function versWav16k(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error("AudioContext indisponible");
  const ctx = new Ctx();
  try {
    const decode = await ctx.decodeAudioData(await blob.arrayBuffer());
    const cible = 16000;
    const hors = new OfflineAudioContext(1, Math.max(1, Math.ceil(decode.duration * cible)), cible);
    const src = hors.createBufferSource();
    src.buffer = decode;
    src.connect(hors.destination);
    src.start();
    const pcm = (await hors.startRendering()).getChannelData(0);
    const octets = new ArrayBuffer(44 + pcm.length * 2);
    const v = new DataView(octets);
    const ecrire = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    ecrire(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); ecrire(8, "WAVE"); ecrire(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, cible, true); v.setUint32(28, cible * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    ecrire(36, "data"); v.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) {
      const x = Math.max(-1, Math.min(1, pcm[i]));
      v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([octets], { type: "audio/wav" });
  } finally {
    ctx.close?.();
  }
}

const extensionAudio = (type = "") =>
  type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";

function BoutonDictee({ editor }) {
  const [ouvert, setOuvert] = useState(false);
  // Boîte en position: fixed ancrée sur le bouton (18/11/2026) : la barre d'outils défile horizontalement depuis le 02/11/2026
  // (overflow) et rognait la boîte « absolute » dans une bande de 41 px, illisible — comme déjà corrigé pour les palettes.
  const ancreRef = useRef(null);
  const [posBoîte, setPosBoîte] = useState({ top: 0, left: 0 });
  const placerBoîte = () => {
    const r = ancreRef.current?.getBoundingClientRect();
    if (r) setPosBoîte({ top: r.bottom + 4, left: Math.max(4, Math.min(r.left, window.innerWidth - 392)) });
  };
  // Refonte du 26/11/2026, 2e version (retour de Joseph : « ça fonctionne mais très lentement, impossible d'enregistrer à
  // ce rythme, on perd le fil des pensées ») : plus AUCUNE attente. La prise est découpée automatiquement aux silences
  // (≈ une phrase, jamais au milieu d'un mot) et chaque morceau est transcrit EN ARRIÈRE-PLAN pendant qu'on continue de
  // parler : le texte définitif apparaît quelques secondes après chaque phrase. « Pause » n'attend rien : on peut reprendre
  // tout de suite, le dernier morceau arrive pendant ce temps. Les transcriptions partent une à une, dans l'ordre.
  // Aperçu en gris = reconnaissance vocale du navigateur quand elle existe (confort seulement, jamais inséré tel quel).
  const [statut, setStatut] = useState("idle"); // idle (micro en cours d'ouverture) | enregistrement | pause
  const [texte, setTexte] = useState("");        // texte DÉFINITIF déjà transcrit (modifiable en pause)
  const [apercu, setApercu] = useState("");      // aperçu en gris du passage en cours (approximatif)
  const [enAttente, setEnAttente] = useState([]); // morceaux envoyés, pas encore revenus : [{ id, apercu }]
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState(null);
  const enregistreurRef = useRef(null);
  const fluxRef = useRef(null);
  const ctxAudioRef = useRef(null);
  const vadRef = useRef(null);
  const abandonRef = useRef(false);     // fermeture : ne plus rien transcrire ni ajouter
  const générationRef = useRef(0);      // un résultat qui revient après fermeture est ignoré
  const fileRef = useRef(Promise.resolve()); // transcriptions en file : une à la fois, dans l'ordre
  const idRef = useRef(0);
  const aEnvoyéRef = useRef(false);     // au moins un morceau audible a été envoyé dans cette boîte
  const texteRef = useRef("");
  texteRef.current = texte;
  const paroleRef = useRef(0);          // durée de parole (ms) du morceau en cours, mesurée par la détection de silences
  // Codes vocaux (« virgule », « point », « à la ligne »… → le signe) : activés par défaut, réglage mémorisé sur l'appareil.
  const [codes, setCodes] = useState(() => { try { return localStorage.getItem("cursus-dictee-codes") !== "0"; } catch { return true; } });
  const codesRef = useRef(codes);
  codesRef.current = codes;
  const changerCodes = (v) => { setCodes(v); try { localStorage.setItem("cursus-dictee-codes", v ? "1" : "0"); } catch { /* stockage indisponible */ } };
  const [aideCodes, setAideCodes] = useState(false);
  // Codes personnels (« code émoji coeur » → ❤️) : propres à l'appareil.
  const [codesPerso, setCodesPerso] = useState(() => {
    try { return nettoyerCodesPerso(JSON.parse(localStorage.getItem("cursus-dictee-codes-perso") || "[]")); } catch { return []; }
  });
  const codesPersoRef = useRef(codesPerso);
  codesPersoRef.current = codesPerso;
  const changerCodesPerso = (l) => { const n = nettoyerCodesPerso(l); setCodesPerso(n); try { localStorage.setItem("cursus-dictee-codes-perso", JSON.stringify(n)); } catch { /* stockage indisponible */ } };
  const [nouveauDit, setNouveauDit] = useState("");
  const [nouveauTexte, setNouveauTexte] = useState("");
  const [nouveauColle, setNouveauColle] = useState(false);
  const zoneRef = useRef(null);
  const recoRef = useRef(null);
  const enregActifRef = useRef(false);
  const recoStopRef = useRef(false);
  const apercuTotalRef = useRef("");    // aperçu cumulé de toute la prise
  const apercuCourantRef = useRef("");  // dernier résultat de la session de reconnaissance en cours
  const apercuCoupeRef = useRef(0);     // longueur de l'aperçu déjà attribuée à des morceaux envoyés
  const APIReco = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

  const lancerReco = useCallback(() => {
    if (!APIReco) return;
    try {
      const reco = new APIReco();
      reco.lang = "fr-FR";
      reco.continuous = true;
      reco.interimResults = true;
      reco.onresult = (e) => {
        let t = "";
        for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
        apercuCourantRef.current = t;
        const total = `${apercuTotalRef.current} ${t}`.trim();
        setApercu(total.slice(Math.min(apercuCoupeRef.current, total.length)).trim());
      };
      // Une erreur de l'aperçu ne coupe JAMAIS l'enregistrement ; seules les erreurs durables arrêtent les relances.
      reco.onerror = (e) => { if (e?.error && e.error !== "no-speech" && e.error !== "aborted") recoStopRef.current = true; };
      reco.onend = () => {
        if (!enregActifRef.current || recoStopRef.current) return;
        apercuTotalRef.current = `${apercuTotalRef.current} ${apercuCourantRef.current}`.trim();
        apercuCourantRef.current = "";
        setTimeout(() => { if (enregActifRef.current && !recoStopRef.current) lancerReco(); }, 250);
      };
      recoRef.current = reco;
      reco.start();
    } catch { /* aperçu indisponible : l'enregistrement continue sans lui */ }
  }, [APIReco]);

  const arrêterReco = () => {
    enregActifRef.current = false;
    try { recoRef.current?.stop(); } catch { /* déjà arrêtée */ }
  };

  // Aperçu attribué au morceau qui part : tout ce qui a été reconnu depuis le morceau précédent.
  const prendreApercu = () => {
    const total = `${apercuTotalRef.current} ${apercuCourantRef.current}`.trim();
    const part = total.slice(Math.min(apercuCoupeRef.current, total.length)).trim();
    apercuCoupeRef.current = total.length;
    setApercu("");
    return part;
  };

  const transcrireMorceau = useCallback(async (blob, id, apercuMorceau, génération) => {
    const retirer = () => setEnAttente((l) => l.filter((m) => m.id !== id));
    // Mis à jour tout de suite (pas au prochain rendu) : le morceau suivant s'en sert comme contexte.
    const ajouter = (t) => {
      if (!t) return;
      const propre = codesRef.current ? appliquerCodesVocaux(t, texteRef.current, codesPersoRef.current) : t;
      const suite = joindreDictée(texteRef.current, propre);
      texteRef.current = suite;
      setTexte(suite);
    };
    try {
      let envoi = blob;
      try { envoi = await versWav16k(blob); }
      catch (e) { console.warn("[dictée] conversion WAV impossible, envoi de l'original :", e?.message); }
      const formulaire = new FormData();
      formulaire.append("audio", envoi, `dictee.${extensionAudio(envoi.type)}`);
      formulaire.append("langue", "fr");
      // Fin du texte déjà obtenu : donnée à l'API comme « ce qui précède » (champ `prompt` côté serveur) pour que le morceau
      // se raccorde (majuscule seulement si une phrase commence vraiment, orthographe des noms déjà vus, ponctuation).
      const contexte = texteRef.current.trim().slice(-300);
      if (contexte) formulaire.append("contexte", contexte);
      const { data, error } = await supabase.functions.invoke("transcrire-audio", { body: formulaire });
      if (error) {
        // « Edge Function returned a non-2xx status code » ne dit rien : le vrai
        // message du serveur (clé OpenAI absente, quota épuisé, session expirée…)
        // est dans le corps de la réponse (24/10/2026).
        let message = error.message;
        try { const corps = await error.context?.json(); if (corps?.error) message = corps.error; } catch { /* corps illisible */ }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      if (génération !== générationRef.current) return; // boîte fermée entre-temps
      ajouter((data?.texte || "").trim());
      retirer();
    } catch (err) {
      if (génération !== générationRef.current) return;
      // Rien ne doit se perdre : l'aperçu de ce passage (non vérifié) est gardé, et l'erreur est dite.
      ajouter(apercuMorceau ? `${apercuMorceau}` : "");
      setErreur(`Un passage n'a pas pu être transcrit (${err.message || "erreur inconnue"}).` + (apercuMorceau ? " Son aperçu approximatif a été conservé : relis-le." : " Tu peux le redire en reprenant l'enregistrement."));
      retirer();
    }
  }, []);

  // Envoie un morceau terminé, en arrière-plan. Un morceau quasi vide est ignoré sans bruit (silence).
  const envoyerMorceau = (blob, apercuMorceau) => {
    console.info("[dictée] taille du morceau audio :", blob.size, "octets");
    // Garde-fou (18/09/2026) — un blob quasi vide (micro coupé, mauvais périphérique d'entrée) pousse les modèles de type
    // Whisper à « halluciner » un texte de complaisance (« you », « Merci. ») : on n'envoie pas, et on ne paie pas.
    if (blob.size < 3000) return;
    aEnvoyéRef.current = true;
    const id = ++idRef.current;
    const génération = générationRef.current;
    setEnAttente((l) => [...l, { id, apercu: apercuMorceau }]);
    fileRef.current = fileRef.current.then(() => transcrireMorceau(blob, id, apercuMorceau, génération)).catch(() => {});
  };

  // Un enregistreur par morceau (un fichier découpé au milieu d'un flux ne se décode pas) : le suivant démarre
  // aussitôt sur le MÊME flux, au moment d'un silence — la coupure ne mange aucun mot.
  const lancerEnregistreur = (flux) => {
    const enregistreur = new MediaRecorder(flux);
    const morceaux = [];
    enregistreur.ondataavailable = (e) => { if (e.data.size > 0) morceaux.push(e.data); };
    enregistreur.onstop = () => {
      if (abandonRef.current) return;
      const blob = new Blob(morceaux, { type: enregistreur.mimeType || "audio/webm" });
      const apercuMorceau = enregistreur.apercuMorceau || "";
      // Un morceau presque sans parole (souffle, bruit de fond, queue de silence) fait « halluciner » le modèle : il invente
      // alors une phrase (ex. « Out of the books », « Merci. »). Moins de 0,4 s de voix mesurée : on ne l'envoie pas.
      const sansParole = enregistreur.paroleMs !== undefined && enregistreur.paroleMs < 400;
      if ((blob.size < 3000 || sansParole) && !aEnvoyéRef.current && enregistreur.dernier && !texteRef.current.trim()) {
        setErreur(
          "Aucun son détecté (enregistrement quasi vide). Vérifie le micro " +
          "sélectionné dans les réglages système/navigateur (pas un " +
          "périphérique débranché ou coupé), puis reprends l'enregistrement " +
          "en parlant dès le début."
        );
      }
      if (!sansParole) envoyerMorceau(blob, apercuMorceau);
    };
    enregistreur.start();
    enregistreurRef.current = enregistreur;
    return enregistreur;
  };

  const couperMorceau = () => {
    const actuel = enregistreurRef.current;
    if (!actuel || actuel.state !== "recording" || !fluxRef.current) return;
    actuel.apercuMorceau = prendreApercu();
    actuel.paroleMs = paroleRef.current;
    paroleRef.current = 0;
    actuel.stop();
    lancerEnregistreur(fluxRef.current);
  };

  // Détecte les silences (niveau sonore toutes les 100 ms) pour couper entre deux phrases.
  const surveillerSilences = (flux) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      ctx.resume?.();
      const analyseur = ctx.createAnalyser();
      analyseur.fftSize = 1024;
      ctx.createMediaStreamSource(flux).connect(analyseur);
      ctxAudioRef.current = ctx;
      const tampon = new Float32Array(analyseur.fftSize);
      let duréeMs = 0, paroleMs = 0, silenceMs = 0;
      vadRef.current = setInterval(() => {
        analyseur.getFloatTimeDomainData(tampon);
        let somme = 0;
        for (let i = 0; i < tampon.length; i++) somme += tampon[i] * tampon[i];
        const niveau = Math.sqrt(somme / tampon.length);
        duréeMs += 100;
        if (niveau > 0.012) { paroleMs += 100; paroleRef.current += 100; silenceMs = 0; } else silenceMs += 100;
        const phraseFinie = paroleMs >= 2000 && silenceMs >= 900;       // une phrase dite, puis un souffle
        const tropLong = duréeMs >= 28000 && paroleMs > 0 && silenceMs >= 250; // jamais plus d'une trentaine de secondes
        const limiteDure = duréeMs >= 45000 && paroleMs > 0;
        if (phraseFinie || tropLong || limiteDure) { duréeMs = 0; paroleMs = 0; silenceMs = 0; couperMorceau(); }
        else if (paroleMs === 0 && duréeMs >= 20000) { duréeMs = 0; silenceMs = 0; } // silence prolongé : on ne coupe pas
      }, 100);
    } catch { /* sans détection de silence : un seul morceau jusqu'à « Pause » */ }
  };

  const arrêterSurveillance = () => {
    clearInterval(vadRef.current);
    vadRef.current = null;
    try { ctxAudioRef.current?.close?.(); } catch { /* déjà fermé */ }
    ctxAudioRef.current = null;
  };

  const démarrer = async () => {
    setErreur(null);
    setApercu("");
    setSecondes(0);
    abandonRef.current = false;
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
      fluxRef.current = flux;
      // Détecte tôt un périphérique sélectionné mais coupé/débranché côté
      // système (18/09/2026) — sans ça, l'enregistrement se déroule
      // normalement à l'écran pendant que le flux audio est en réalité
      // muet, et l'échec n'apparaît qu'après coup sous forme de "you".
      const pisteAudio = flux.getAudioTracks()[0];
      if (pisteAudio?.muted) {
        flux.getTracks().forEach((piste) => piste.stop());
        fluxRef.current = null;
        setErreur("Le micro sélectionné ne capte aucun son (coupé ou débranché côté système). Vérifie le périphérique d'entrée dans les réglages du navigateur/système.");
        setStatut("pause");
        return;
      }
      aEnvoyéRef.current = false;
      paroleRef.current = 0;
      apercuTotalRef.current = "";
      apercuCourantRef.current = "";
      apercuCoupeRef.current = 0;
      recoStopRef.current = false;
      enregActifRef.current = true;
      lancerEnregistreur(flux);
      surveillerSilences(flux);
      lancerReco();
      setStatut("enregistrement");
    } catch (err) {
      setErreur("Micro inaccessible : " + (err.message || "permission refusée."));
      setStatut("pause");
    }
  };

  // « Pause » : n'attend RIEN. Le dernier morceau part en arrière-plan ; on peut relire, corriger ou reprendre aussitôt.
  const mettreEnPause = () => {
    arrêterReco();
    arrêterSurveillance();
    const actuel = enregistreurRef.current;
    if (actuel && actuel.state === "recording") {
      actuel.apercuMorceau = prendreApercu();
      actuel.paroleMs = paroleRef.current;
      actuel.dernier = true;
      actuel.stop();
    }
    fluxRef.current?.getTracks().forEach((piste) => piste.stop());
    fluxRef.current = null;
    setStatut("pause");
  };

  const fermer = () => {
    abandonRef.current = true;
    générationRef.current += 1;
    arrêterReco();
    arrêterSurveillance();
    try { recoRef.current?.abort?.(); } catch { /* déjà arrêtée */ }
    if (enregistreurRef.current?.state === "recording") enregistreurRef.current.stop();
    fluxRef.current?.getTracks().forEach((piste) => piste.stop());
    fluxRef.current = null;
    setOuvert(false);
    setStatut("idle");
    setTexte("");
    setApercu("");
    setEnAttente([]);
    setSecondes(0);
    setErreur(null);
  };

  // Ne jamais perdre du texte dicté sur un clic involontaire (micro ou ✕) : confirmation s'il y a quelque chose.
  const annuler = () => {
    if ((texte.trim() || apercu.trim() || enAttente.length) && !window.confirm("Abandonner le texte dicté ? Il n'a pas encore été inséré dans le chapitre.")) return;
    fermer();
  };

  const insérer = () => {
    const t = texte.trim();
    if (t) {
      // Texte posé à l'endroit du curseur (comme une frappe) ; chaque « à la ligne » dicté coupe le paragraphe à cet endroit.
      const lignes = t.split(/\n+/).filter(Boolean);
      editor.commands.focus();
      lignes.forEach((l, i) => {
        if (i > 0) editor.commands.splitBlock();
        editor.commands.insertContent({ type: "text", text: i === lignes.length - 1 ? `${l} ` : l });
      });
      editor.commands.scrollIntoView();
    }
    fermer();
  };

  useEffect(() => {
    if (statut !== "enregistrement") return undefined;
    const minuteur = setInterval(() => setSecondes((s) => s + 1), 1000);
    return () => clearInterval(minuteur);
  }, [statut]);

  // Pendant la prise, la zone suit le texte qui s'allonge.
  useEffect(() => {
    if (statut !== "pause" && zoneRef.current) zoneRef.current.scrollTop = zoneRef.current.scrollHeight;
  }, [texte, apercu, enAttente, statut]);

  useEffect(() => () => {
    abandonRef.current = true;
    enregActifRef.current = false;
    clearInterval(vadRef.current);
    try { ctxAudioRef.current?.close?.(); } catch { /* déjà fermé */ }
    try { recoRef.current?.abort?.(); } catch { /* déjà arrêtée */ }
    fluxRef.current?.getTracks().forEach((piste) => piste.stop());
  }, []);

  const durée = `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
  const nbAttente = enAttente.length;
  const aperçuEnAttente = enAttente.map((m) => m.apercu).filter(Boolean).join(" ");
  const grisBrut = `${aperçuEnAttente} ${apercu}`.trim(); // ce qui est dit mais pas encore définitif
  const grisTotal = codes ? appliquerCodesVocaux(grisBrut, texte, codesPerso) : grisBrut;
  const libellé = {
    idle: "Ouverture du micro…",
    enregistrement: `Enregistrement en cours · ${durée}`,
    pause: nbAttente ? "En pause — le dernier passage arrive…" : "En pause — relis, corrige, puis reprends ou insère",
  }[statut];
  const bouton = { padding: "7px 10px", fontSize: 12, borderRadius: 6, cursor: "pointer", fontFamily: "inherit", border: "none" };

  return (
    <div ref={ancreRef} style={{ position: "relative" }}>
      <BoutonOutil
        actif={ouvert}
        titre="Dicter un texte (micro)"
        onClick={() => (ouvert ? annuler() : (placerBoîte(), setOuvert(true), démarrer()))}
      >
        🎙
      </BoutonOutil>
      {ouvert && (
        <div style={{
          position: "fixed", top: posBoîte.top, left: posBoîte.left, zIndex: 200,
          background: "#fff", border: "0.5px solid #ddd", borderRadius: 8, color: "#1a1a1a",
          boxShadow: "0 4px 14px rgba(0,0,0,0.15)", padding: 12, width: 380, maxWidth: "calc(100vw - 8px)", boxSizing: "border-box",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: statut === "enregistrement" ? "#E24B4A" : "#555" }}>
              {statut === "enregistrement" && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E24B4A", flexShrink: 0 }} />}
              {libellé}
            </div>
            <button onClick={annuler} aria-label="Fermer la dictée" title="Fermer"
              style={{ background: "none", border: "none", cursor: "pointer", fontSize: 14, color: "#888", padding: "0 2px", fontFamily: "inherit" }}>✕</button>
          </div>

          {statut === "pause" ? (
            <textarea
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              rows={7}
              placeholder="Rien n'est encore transcrit. Clique sur « Reprendre l'enregistrement »."
              style={{ width: "100%", fontSize: 13, color: "#1a1a1a", background: "#fff", fontFamily: "inherit", boxSizing: "border-box", border: "0.5px solid #ddd", borderRadius: 6, padding: 8, resize: "vertical" }}
            />
          ) : (
            <div ref={zoneRef} style={{ height: 150, overflowY: "auto", whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.5, color: "#1a1a1a", background: "#fafafa", border: "0.5px solid #ddd", borderRadius: 6, padding: 8 }}>
              {texte}
              {texte && grisTotal ? " " : ""}
              <span style={{ color: "#8a8a8a", fontStyle: "italic" }}>{grisTotal}</span>
              {!texte && !grisTotal && statut === "enregistrement" && (
                <span style={{ color: "#aaa" }}>
                  {APIReco
                    ? "Parle : ce que tu dis s'affichera ici, puis sera mis au propre phrase après phrase…"
                    : "Parle : ton texte s'affichera ici, mis au propre quelques secondes après chaque phrase."}
                </span>
              )}
            </div>
          )}
          {statut === "pause" && aperçuEnAttente && (
            <div style={{ fontSize: 11, color: "#8a8a8a", fontStyle: "italic", marginTop: 4 }}>⏳ Arrive : {aperçuEnAttente}</div>
          )}
          {nbAttente > 0 && !(statut === "pause" && aperçuEnAttente) && (
            <div style={{ fontSize: 10.5, color: "#999", marginTop: 4 }}>
              ⏳ {nbAttente} passage{nbAttente > 1 ? "s" : ""} en cours de mise au propre — tu peux continuer à parler.
            </div>
          )}
          {statut === "enregistrement" && grisTotal && (
            <div style={{ fontSize: 10.5, color: "#999", marginTop: 4 }}>
              En gris : pas encore définitif (aperçu approximatif). Le texte définitif, plus précis, le remplace tout seul.
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8, fontSize: 11, color: "#666" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
              <input type="checkbox" checked={codes} onChange={(e) => changerCodes(e.target.checked)} />
              Codes vocaux (dis « code virgule », « code point »…)
            </label>
            <button onClick={() => setAideCodes((v) => !v)} aria-expanded={aideCodes}
              style={{ background: "none", border: "none", cursor: "pointer", color: "#534AB7", fontSize: 11, fontFamily: "inherit", padding: 0 }}>
              {aideCodes ? "Masquer la liste" : "Liste des codes"}
            </button>
          </div>
          {aideCodes && (
            <div style={{ fontSize: 11, color: "#444", background: "#F7F6FE", borderRadius: 6, padding: "6px 8px", marginTop: 4, lineHeight: 1.6 }}>
              {CODES_VOCAUX.map((c) => (
                <div key={c.dit}><b>{c.dit}</b> → {c.signe}</div>
              ))}
              <div style={{ color: "#777", marginTop: 4 }}>Parenthèses ou crochets imbriqués : « code ouvrez trois parenthèses », « code fermez deux parenthèses » (ou « code ouvrez la parenthèse » / « code fermez la parenthèse » une à une). « code parenthèse » seul ouvre puis ferme à tour de rôle (un seul niveau).</div>
              {codesPerso.length > 0 && <div style={{ marginTop: 6, fontWeight: 600 }}>Mes codes</div>}
              {codesPerso.map((c) => (
                <div key={c.dit} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span style={{ flex: 1, minWidth: 0 }}><b>code {c.dit}</b> → {c.texte}{c.colle ? " (collé aux mots)" : ""}</span>
                  <button onClick={() => changerCodesPerso(codesPerso.filter((x) => x.dit !== c.dit))} aria-label={`Supprimer le code ${c.dit}`}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#A32D2D", fontSize: 13, padding: 0 }}>✕</button>
                </div>
              ))}
              <div style={{ marginTop: 6, fontWeight: 600 }}>Ajouter un code</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", marginTop: 2 }}>
                <span>code</span>
                <input value={nouveauDit} onChange={(e) => setNouveauDit(e.target.value)} placeholder="émoji coeur" aria-label="Mot à dire après « code »"
                  style={{ flex: "1 1 90px", minWidth: 0, fontSize: 16, padding: "3px 5px", border: "1px solid #ccc", borderRadius: 4 }} />
                <span>→</span>
                <input value={nouveauTexte} onChange={(e) => setNouveauTexte(e.target.value)} placeholder="❤️" aria-label="Texte ou émoji à écrire"
                  style={{ flex: "1 1 60px", minWidth: 0, fontSize: 16, padding: "3px 5px", border: "1px solid #ccc", borderRadius: 4 }} />
              </div>
              <label style={{ display: "flex", gap: 5, alignItems: "center", marginTop: 3 }}>
                <input type="checkbox" checked={nouveauColle} onChange={(e) => setNouveauColle(e.target.checked)} /> Coller aux mots voisins (sans espace)
              </label>
              <button onClick={() => {
                const l = nettoyerCodesPerso([{ dit: nouveauDit, texte: nouveauTexte, colle: nouveauColle }]);
                if (!l.length) return;
                changerCodesPerso([...codesPerso.filter((x) => x.dit.toLowerCase() !== l[0].dit.toLowerCase()), l[0]]);
                setNouveauDit(""); setNouveauTexte(""); setNouveauColle(false);
              }} style={{ marginTop: 4, padding: "3px 10px", fontSize: 12, border: "1px solid #7F77DD", background: "#fff", color: "#534AB7", borderRadius: 4, cursor: "pointer", fontFamily: "inherit" }}>
                + Ajouter ce code
              </button>
              <div style={{ color: "#777", marginTop: 4 }}>Sans le mot « code », rien ne change : « un point de vue », « la virgule » restent des mots. Une consigne en phrase (« entre guillemets pour… ») n'est pas un code : elle est écrite telle quelle.</div>
            </div>
          )}

          {erreur && (
            <div style={{ fontSize: 11.5, color: "#A32D2D", background: "#FCEBEB", borderRadius: 6, padding: "6px 8px", marginTop: 8, lineHeight: 1.45 }}>{erreur}</div>
          )}

          {statut === "enregistrement" && (
            <button onClick={mettreEnPause} style={{ ...bouton, width: "100%", marginTop: 8, color: "#fff", background: "#7F77DD" }}>
              ⏸ Pause
            </button>
          )}
          {statut === "pause" && (
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <button onClick={démarrer} style={{ ...bouton, flex: 1, color: "#534AB7", background: "#EEEDFE" }}>
                🎙 Reprendre l'enregistrement
              </button>
              <button onClick={insérer} disabled={!texte.trim() || nbAttente > 0}
                style={{ ...bouton, flex: 1, color: "#fff", background: texte.trim() && !nbAttente ? "#7F77DD" : "#c9c6ee", cursor: texte.trim() && !nbAttente ? "pointer" : "default" }}>
                {nbAttente ? "Un instant…" : "Insérer dans le texte"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Composant : Barre d'outils ──────────────────────────────────────────────────

function BarreOutils({ editor, modeFocus, onToggleFocus, mobile = false }) {
  const [plus, setPlus] = useState(false); // mobile : le reste de la barre derrière « Plus »
  // Sélecteurs de couleur — surlignage (16/09/2026) puis couleur de police
  // (18/09/2026, même demande de liste d'attente #2, complétée après coup :
  // "j'aurais voulu avoir une palette de couleur pour le texte"). Un seul
  // état pour les deux popovers : ouvrir l'un ferme l'autre, plutôt que
  // deux booléens indépendants qui pourraient rester ouverts ensemble.
  const [paletteActive, setPaletteActive] = useState(null); // null | "surlignage" | "couleur"
  // Les palettes sont en position: fixed (ancrées sur leur bouton) : la barre défile horizontalement (overflow) et rognerait
  // sinon une palette en position: absolute (02/11/2026).
  const [posPalette, setPosPalette] = useState({ top: 0, left: 0 });
  const ouvrirPalette = (nom) => (e) => {
    const r = e.currentTarget.closest("[data-ancre-palette]")?.getBoundingClientRect();
    if (r) setPosPalette({ top: r.bottom + 4, left: Math.max(4, Math.min(r.left, window.innerWidth - 190)) });
    setPaletteActive((v) => (v === nom ? null : nom));
  };
  const zoneCouleursRef = useRef(null);

  // Ferme le popover ouvert au clic ailleurs dans la page — absent de la
  // première version (16/09/2026), signalé comme lacune mineure en interne,
  // corrigé ici en même temps que l'ajout de la couleur de police.
  useEffect(() => {
    if (!paletteActive) return;
    const fermerSiExterieur = (e) => {
      if (zoneCouleursRef.current && !zoneCouleursRef.current.contains(e.target)) {
        setPaletteActive(null);
      }
    };
    document.addEventListener("mousedown", fermerSiExterieur);
    return () => document.removeEventListener("mousedown", fermerSiExterieur);
  }, [paletteActive]);

  if (!editor) return null;

  const COULEURS_SURLIGNAGE = [
    { nom: "Jaune", valeur: "#FFF176" },
    { nom: "Vert", valeur: "#A5D6A7" },
    { nom: "Bleu", valeur: "#90CAF9" },
    { nom: "Rose", valeur: "#F48FB1" },
    { nom: "Orange", valeur: "#FFCC80" },
  ];
  const appliquerCouleur = (couleur) => {
    editor.chain().focus().setHighlight({ color: couleur }).run();
    setPaletteActive(null);
  };
  const retirerSurlignage = () => {
    editor.chain().focus().unsetHighlight().run();
    setPaletteActive(null);
  };

  // Marqueur "à analyser" pour le co-pilote (18/09/2026, remplace le vert
  // du 18/09/2026 même jour) — un bouton dédié à un clic, avec une couleur
  // fixe hors de la palette de surlignage ci-dessus, plutôt qu'une des 5
  // teintes déjà utilisables librement : demande explicite de Joseph
  // ("pour éviter une erreur") — le vert pouvait aussi être surligné pour
  // une tout autre raison (mise en valeur), ce qui aurait fait analyser
  // par erreur un passage juste décoré. Le gris n'a aucun autre usage
  // décoratif dans l'éditeur, donc aucune ambiguïté possible. Doit rester
  // synchronisée à la main avec COULEUR_SURLIGNAGE_ANALYSE dans
  // CopiloteIA.jsx (aucun import partagé entre les deux fichiers).
  const COULEUR_SURLIGNAGE_ANALYSE = "#BDBDBD";
  const basculerSurlignageAnalyse = () => {
    if (editor.isActive("highlight", { color: COULEUR_SURLIGNAGE_ANALYSE })) {
      editor.chain().focus().unsetHighlight().run();
    } else {
      editor.chain().focus().setHighlight({ color: COULEUR_SURLIGNAGE_ANALYSE }).run();
    }
  };

  const COULEURS_TEXTE = [
    { nom: "Rouge", valeur: "#D32F2F" },
    { nom: "Bleu", valeur: "#1565C0" },
    { nom: "Vert", valeur: "#2E7D32" },
    { nom: "Violet", valeur: "#6A1B9A" },
    { nom: "Orange", valeur: "#E65100" },
  ];
  const appliquerCouleurTexte = (couleur) => {
    editor.chain().focus().setColor(couleur).run();
    setPaletteActive(null);
  };
  const retirerCouleurTexte = () => {
    editor.chain().focus().unsetColor().run();
    setPaletteActive(null);
  };

  // Insertion d'image (24/09/2026, liste d'attente — demande de Joseph :
  // "pouvoir intégrer des schémas ou des photos dans le texte, dans
  // CursEdit"). Upload vers le bucket Supabase Storage `images-manuscrits`
  // (public, un dossier par utilisateur via son user_id — voir la policy
  // RLS d'insertion, envoyée séparément en SQL), puis insertion de l'URL
  // publique dans l'éditeur. Phase 1 seulement : CursAudit/CopiloteIA ne
  // "voient" pas encore le contenu de l'image (voir commentaire sur
  // Image.configure plus bas dans useEditor).
  const inputImageRef = useRef(null);
  // Le ruban (onglet Insertion) demande l'insertion d'une image par un événement.
  useEffect(() => {
    const ouvrir = () => inputImageRef.current?.click();
    window.addEventListener("cursus-inserer-image", ouvrir);
    return () => window.removeEventListener("cursus-inserer-image", ouvrir);
  }, []);
  const [téléversementImage, setTéléversementImage] = useState(false);
  const [erreurImage, setErreurImage] = useState(null);
  const TAILLE_MAX_IMAGE = 8 * 1024 * 1024; // 8 Mo

  const téléverserImage = async (fichier) => {
    if (!fichier) return;
    setErreurImage(null);
    if (!fichier.type.startsWith("image/")) {
      setErreurImage("Ce fichier n'est pas une image.");
      return;
    }
    if (fichier.size > TAILLE_MAX_IMAGE) {
      setErreurImage("Image trop lourde (8 Mo maximum).");
      return;
    }
    setTéléversementImage(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non connecté.");
      const extension = (fichier.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const chemin = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
      const { error: erreurUpload } = await supabase.storage
        .from("images-manuscrits")
        .upload(chemin, fichier, { contentType: fichier.type, upsert: false });
      if (erreurUpload) throw erreurUpload;
      const { data: { publicUrl } } = supabase.storage.from("images-manuscrits").getPublicUrl(chemin);
      editor.chain().focus().setImage({ src: publicUrl, alt: fichier.name }).run();
    } catch (err) {
      journaliserErreur("Editeur:téléverserImage", err.message);
      setErreurImage("Échec de l'envoi de l'image. Réessaie.");
    } finally {
      setTéléversementImage(false);
    }
  };

  const Sep = () => (
    <div style={{ width: 0.5, height: 18, background: "#e5e5e5", margin: "0 4px" }} />
  );

  // Style de paragraphe, police, taille, interligne (28/10/2026) — valeurs lues dans l'éditeur à chaque rendu.
  const styleSélecteur = (largeur) => ({
    width: largeur, maxWidth: "100%", fontSize: 12, padding: "3px 4px", fontFamily: "inherit", color: "#444",
    border: "0.5px solid #ddd", borderRadius: 6, background: "#fff", cursor: "pointer", minWidth: 0,
  });
  const styleActuel = [1, 2, 3, 4, 5, 6].map((n) => (editor.isActive("heading", { level: n }) ? `h${n}` : null)).find(Boolean)
    || (editor.isActive("blockquote") ? "quote" : "p");
  const policeActuelle = editor.getAttributes("textStyle").fontFamily || "";
  const tailleActuelle = editor.getAttributes("textStyle").fontSize || "";
  const interligneActuel = editor.getAttributes("paragraph").lineHeight || editor.getAttributes("heading").lineHeight || "";
  const appliquerStyle = (v) => {
    const c = editor.chain().focus();
    if (v === "p") { if (editor.isActive("blockquote")) c.lift("blockquote"); c.setParagraph().run(); }
    else if (v === "quote") { if (!editor.isActive("blockquote")) c.setParagraph().toggleBlockquote().run(); }
    else { if (editor.isActive("blockquote")) c.lift("blockquote"); c.setHeading({ level: Number(v.slice(1)) }).run(); }
  };
  const appliquerPolice = (v) => (v ? editor.chain().focus().setFontFamily(v).run() : editor.chain().focus().unsetFontFamily().run());
  const appliquerTaille = (v) => (v ? editor.chain().focus().setFontSize(v).run() : editor.chain().focus().unsetFontSize().run());
  const appliquerInterligne = (v) => (v ? editor.chain().focus().setLineHeight(v).run() : editor.chain().focus().unsetLineHeight().run());
  const appliquerCasse = (mode) => { changerCasse(editor, mode); editor.commands.focus(); };

  const barreComplete = (
    <div style={{
      display: "flex", alignItems: "center", gap: 2,
      padding: "6px 16px",
      borderBottom: "0.5px solid #e5e5e5",
      background: "#fafafa",
      flexWrap: mobile ? "wrap" : "nowrap",
      ...(mobile ? {} : { overflowX: "auto" }),
      transition: "opacity 0.3s",
      opacity: modeFocus ? 0.3 : 1,
    }}
      className={mobile ? undefined : "barre-defile"}
      onScroll={() => { if (paletteActive) setPaletteActive(null); }}
      onMouseEnter={(e) => { if (modeFocus) e.currentTarget.style.opacity = 1; }}
      onMouseLeave={(e) => { if (modeFocus) e.currentTarget.style.opacity = 0.3; }}
    >
      <style>{`.barre-defile{scrollbar-width:thin}.barre-defile>*{flex-shrink:0}`}</style>
      {/* Style de paragraphe, police, taille (28/10/2026) — à la façon du ruban Word : « Normal »
          existe enfin (avant : seulement six boutons Titre qui basculaient). */}
      <select value={styleActuel} onChange={(e) => appliquerStyle(e.target.value)} title="Style du paragraphe"
        style={styleSélecteur(118)}>
        <option value="p">Normal</option>
        <option value="h1">Titre 1</option>
        <option value="h2">Titre 2</option>
        <option value="h3">Titre 3</option>
        <option value="h4">Titre 4</option>
        <option value="h5">Titre 5</option>
        <option value="h6">Titre 6</option>
        <option value="quote">Citation</option>
      </select>
      <select value={policeActuelle} onChange={(e) => appliquerPolice(e.target.value)} title="Police de caractères"
        style={styleSélecteur(132)}>
        <option value="">Police (défaut)</option>
        {POLICES.map((p) => <option key={p.nom} value={p.valeur} style={{ fontFamily: p.valeur }}>{p.nom}</option>)}
        {policeActuelle && !POLICES.some((p) => p.valeur === policeActuelle) && <option value={policeActuelle}>{policeActuelle.split(",")[0]}</option>}
      </select>
      <select value={tailleActuelle} onChange={(e) => appliquerTaille(e.target.value)} title="Taille des caractères (points)"
        style={styleSélecteur(86)}>
        <option value="">{`Taille (${TAILLE_DEFAUT_PT})`}</option>
        {TAILLES_PT.map((t) => <option key={t} value={`${t}pt`}>{t}</option>)}
        {tailleActuelle && !TAILLES_PT.some((t) => `${t}pt` === tailleActuelle) && <option value={tailleActuelle}>{tailleActuelle}</option>}
      </select>
      <BoutonOutil actif={false} titre="Agrandir les caractères"
        onClick={() => editor.chain().focus().setFontSize(`${tailleVoisine(taillePtDepuisCss(tailleActuelle), 1)}pt`).run()}><span style={{ fontSize: 14 }}>A</span><sup style={{ fontSize: 9 }}>+</sup></BoutonOutil>
      <BoutonOutil actif={false} titre="Réduire les caractères"
        onClick={() => editor.chain().focus().setFontSize(`${tailleVoisine(taillePtDepuisCss(tailleActuelle), -1)}pt`).run()}><span style={{ fontSize: 11 }}>A</span><sup style={{ fontSize: 9 }}>−</sup></BoutonOutil>
      <select value="" onChange={(e) => { if (e.target.value) appliquerCasse(e.target.value); e.target.value = ""; }} title="Changer la casse (sélectionnez d'abord du texte)"
        style={styleSélecteur(54)}>
        <option value="">Aa</option>
        <option value="phrase">Majuscule en début de phrase</option>
        <option value="min">minuscules</option>
        <option value="maj">MAJUSCULES</option>
        <option value="mots">Première Lettre De Chaque Mot</option>
      </select>
      <BoutonOutil actif={false} titre="Effacer la mise en forme (police, taille, couleur, gras, italique… et retour au style Normal)"
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().unsetLineHeight().run()}>
        <span style={{ fontSize: 12 }}>A</span><span style={{ fontSize: 10, color: "#D32F2F" }}>✕</span>
      </BoutonOutil>

      <Sep />

      {/* Formatage inline */}
      <BoutonOutil actif={editor.isActive("bold")} titre="Gras (Ctrl+B)"
        onClick={() => editor.chain().focus().toggleBold().run()}><b>G</b></BoutonOutil>
      <BoutonOutil actif={editor.isActive("italic")} titre="Italique (Ctrl+I)"
        onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></BoutonOutil>
      <BoutonOutil actif={editor.isActive("underline")} titre="Souligné (Ctrl+U)"
        onClick={() => editor.chain().focus().toggleUnderline().run()}><u>S</u></BoutonOutil>
      <BoutonOutil actif={editor.isActive("strike")} titre="Barré"
        onClick={() => editor.chain().focus().toggleStrike().run()}><s>ab</s></BoutonOutil>
      <BoutonOutil actif={editor.isActive("subscript")} titre="Indice (x₂)"
        onClick={() => editor.chain().focus().toggleSubscript().run()}>x<sub style={{ fontSize: 9 }}>2</sub></BoutonOutil>
      <BoutonOutil actif={editor.isActive("superscript")} titre="Exposant (x²)"
        onClick={() => editor.chain().focus().toggleSuperscript().run()}>x<sup style={{ fontSize: 9 }}>2</sup></BoutonOutil>
      {/* Couleur de texte + surlignage (16-18/09/2026, liste d'attente #2) —
          regroupés dans une même zone (ref commune pour le clic-extérieur).
          Icônes choisies pour être reconnaissables sans légende : "A"
          souligné d'une barre colorée = couleur de police (convention
          Word/Docs), crayon = surlignage — le "✦" d'origine ne se lisait
          pas comme un outil de couleur. */}
      <div ref={zoneCouleursRef} style={{ display: "flex", alignItems: "center", gap: 2 }}>
        <div data-ancre-palette style={{ position: "relative" }}>
          <BoutonOutil actif={editor.isActive("textStyle") && !!editor.getAttributes("textStyle").color}
            titre="Couleur du texte"
            onClick={ouvrirPalette("couleur")}>
            <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", lineHeight: 1 }}>
              <span>A</span>
              <span style={{
                width: 12, height: 2.5, marginTop: 1, borderRadius: 1,
                background: editor.getAttributes("textStyle").color || "#999",
              }} />
            </span>
          </BoutonOutil>
          {paletteActive === "couleur" && (
            <div style={{
              position: "fixed", top: posPalette.top, left: posPalette.left, zIndex: 60,
              background: "#fff", border: "0.5px solid #e5e5e5", borderRadius: 8,
              padding: 6, display: "flex", gap: 5, boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            }}>
              {COULEURS_TEXTE.map((c) => (
                <button key={c.valeur} onClick={() => appliquerCouleurTexte(c.valeur)} title={c.nom}
                  style={{
                    width: 20, height: 20, borderRadius: "50%", cursor: "pointer",
                    background: c.valeur, border: "0.5px solid rgba(0,0,0,0.1)", padding: 0,
                  }} />
              ))}
              <button onClick={retirerCouleurTexte} title="Couleur par défaut"
                style={{
                  width: 20, height: 20, borderRadius: "50%", cursor: "pointer",
                  background: "#fff", border: "0.5px solid #ccc", color: "#999",
                  fontSize: 11, lineHeight: "18px", padding: 0,
                }}>✕</button>
            </div>
          )}
        </div>

        <div data-ancre-palette style={{ position: "relative" }}>
          <BoutonOutil actif={editor.isActive("highlight")} titre="Surligner le texte"
            onClick={ouvrirPalette("surlignage")}>🖍️</BoutonOutil>
          {paletteActive === "surlignage" && (
            <div style={{
              position: "fixed", top: posPalette.top, left: posPalette.left, zIndex: 60,
              background: "#fff", border: "0.5px solid #e5e5e5", borderRadius: 8,
              padding: 6, display: "flex", gap: 5, boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
            }}>
              {COULEURS_SURLIGNAGE.map((c) => (
                <button key={c.valeur} onClick={() => appliquerCouleur(c.valeur)} title={c.nom}
                  style={{
                    width: 20, height: 20, borderRadius: "50%", cursor: "pointer",
                    background: c.valeur, border: "0.5px solid rgba(0,0,0,0.1)", padding: 0,
                  }} />
              ))}
              <button onClick={retirerSurlignage} title="Retirer le surlignage"
                style={{
                  width: 20, height: 20, borderRadius: "50%", cursor: "pointer",
                  background: "#fff", border: "0.5px solid #ccc", color: "#999",
                  fontSize: 11, lineHeight: "18px", padding: 0,
                }}>✕</button>
            </div>
          )}
        </div>

        {/* Marqueur "à analyser" (18/09/2026) — bouton à un clic, couleur
            fixe hors palette (voir commentaire sur COULEUR_SURLIGNAGE_ANALYSE
            ci-dessus), pas de popover. */}
        <BoutonOutil actif={editor.isActive("highlight", { color: COULEUR_SURLIGNAGE_ANALYSE })}
          titre="Surligneur pour analyses"
          onClick={basculerSurlignageAnalyse}>
          <IconeLoupe type="analyse" taille={20} />
        </BoutonOutil>
        {/* CORRECTIF 24/09/2026 — accept="image/*" seul faisait apparaître un
            dossier vide dans le sélecteur de fichiers sur le poste de
            Joseph (quirk connu : certains navigateurs/OS traduisent
            "image/*" en une liste d'extensions incomplète, qui exclut des
            photos réelles au lieu de simplement filtrer). La validation
            réelle se fait déjà côté JS (téléverserImage vérifie
            fichier.type), donc l'attribut accept n'a plus qu'un rôle de
            confort visuel — élargi avec des extensions explicites plutôt
            que retiré, pour garder un filtrage utile quand il fonctionne. */}
        <input ref={inputImageRef} type="file"
          accept="image/*,.jpg,.jpeg,.png,.gif,.webp,.bmp,.heic,.heif"
          style={{ display: "none" }}
          onChange={(e) => { téléverserImage(e.target.files?.[0]); e.target.value = ""; }} />
        <BoutonOutil désactivé={téléversementImage} titre="Insérer une image"
          onClick={() => inputImageRef.current?.click()}>
          {téléversementImage ? "…" : "🖼️"}
        </BoutonOutil>
      </div>
      {erreurImage && (
        <div style={{ fontSize: 11, color: "#A32D2D", padding: "2px 4px", width: "100%" }}>{erreurImage}</div>
      )}

      <Sep />

      {/* Listes */}
      <BoutonOutil actif={editor.isActive("bulletList")} titre="Liste à puces"
        onClick={() => editor.chain().focus().toggleBulletList().run()}>≡</BoutonOutil>
      <BoutonOutil actif={editor.isActive("orderedList")} titre="Liste numérotée"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</BoutonOutil>

      <Sep />

      {/* Blocs */}
      <BoutonOutil actif={editor.isActive("blockquote")} titre="Citation"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}>❝</BoutonOutil>
      <BoutonOutil actif={editor.isActive("code")} titre="Code inline"
        onClick={() => editor.chain().focus().toggleCode().run()}>{"`"}</BoutonOutil>
      <BoutonOutil actif={false} titre="Séparateur horizontal"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}>—</BoutonOutil>

      <Sep />

      {/* Alignement — extension TextAlign déjà installée mais jamais exposée
          dans la barre d'outils jusqu'ici. Ajouté 24/07/2026. */}
      <BoutonOutil actif={editor.isActive({ textAlign: "left" })} titre="Aligner à gauche"
        onClick={() => editor.chain().focus().setTextAlign("left").run()}>⇤</BoutonOutil>
      <BoutonOutil actif={editor.isActive({ textAlign: "center" })} titre="Centrer"
        onClick={() => editor.chain().focus().setTextAlign("center").run()}>≡</BoutonOutil>
      <BoutonOutil actif={editor.isActive({ textAlign: "right" })} titre="Aligner à droite"
        onClick={() => editor.chain().focus().setTextAlign("right").run()}>⇥</BoutonOutil>
      <BoutonOutil actif={editor.isActive({ textAlign: "justify" })} titre="Justifier (étiré)"
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}>☰</BoutonOutil>
      <BoutonOutil actif={false} titre="Diminuer le retrait"
        onClick={() => (editor.isActive("listItem") ? editor.chain().focus().liftListItem("listItem").run() : editor.chain().focus().changerRetrait(-1).run())}>⇠</BoutonOutil>
      <BoutonOutil actif={false} titre="Augmenter le retrait"
        onClick={() => (editor.isActive("listItem") ? editor.chain().focus().sinkListItem("listItem").run() : editor.chain().focus().changerRetrait(1).run())}>⇢</BoutonOutil>
      <select value={interligneActuel} onChange={(e) => appliquerInterligne(e.target.value)} title="Interligne"
        style={styleSélecteur(90)}>
        <option value="">Interligne</option>
        {INTERLIGNES.map((v) => <option key={v} value={v}>{v.replace(".", ",")}</option>)}
        {interligneActuel && !INTERLIGNES.includes(interligneActuel) && <option value={interligneActuel}>{interligneActuel}</option>}
      </select>

      <Sep />

      <BoutonOutil actif={false} titre="Insérer une note de bas de page"
        onClick={() => editor.chain().focus().insertContent({ type: "note", attrs: { texte: "" } }).run()}>
        📝
      </BoutonOutil>

      <BoutonDictee editor={editor} />

      <Sep />

      {/* Historique */}
      <BoutonOutil grand={mobile} actif={false} titre="Annuler (Ctrl+Z)"
        désactivé={!editor.can().undo()}
        onClick={() => editor.chain().focus().undo().run()}>↩</BoutonOutil>
      <BoutonOutil grand={mobile} actif={false} titre="Rétablir (Ctrl+Y)"
        désactivé={!editor.can().redo()}
        onClick={() => editor.chain().focus().redo().run()}>↪</BoutonOutil>

      <div style={{ flex: 1 }} />

      {/* Mode focus */}
      <BoutonOutil actif={modeFocus} titre={modeFocus ? "Quitter le mode focus" : "Mode focus (F11)"}
        onClick={onToggleFocus}>
        {modeFocus ? "⊡" : "⊞"}
      </BoutonOutil>
    </div>
  );

  if (!mobile) return barreComplete;
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "3px 8px", borderBottom: "0.5px solid #e5e5e5", background: "#fafafa", opacity: modeFocus ? 0.3 : 1 }}>
        {!plus && (<>
        <BoutonOutil actif={editor.isActive("bold")} titre="Gras" onClick={() => editor.chain().focus().toggleBold().run()}><b>G</b></BoutonOutil>
        <BoutonOutil actif={editor.isActive("italic")} titre="Italique" onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></BoutonOutil>
        <BoutonOutil actif={editor.isActive("underline")} titre="Souligné" onClick={() => editor.chain().focus().toggleUnderline().run()}><u>S</u></BoutonOutil>
        <select value={styleActuel} onChange={(e) => appliquerStyle(e.target.value)} title="Style du paragraphe" style={styleSélecteur(92)}>
          <option value="p">Normal</option><option value="h1">Titre 1</option><option value="h2">Titre 2</option><option value="h3">Titre 3</option>
          <option value="h4">Titre 4</option><option value="h5">Titre 5</option><option value="h6">Titre 6</option><option value="quote">Citation</option>
        </select>
        <BoutonOutil actif={editor.isActive("bulletList")} titre="Liste à puces" onClick={() => editor.chain().focus().toggleBulletList().run()}>≡</BoutonOutil>
        <BoutonOutil actif={editor.isActive("orderedList")} titre="Liste numérotée" onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</BoutonOutil>
        <BoutonOutil grand désactivé={!editor.can().undo()} titre="Annuler" onClick={() => editor.chain().focus().undo().run()}>↩</BoutonOutil>
        <BoutonOutil grand désactivé={!editor.can().redo()} titre="Rétablir" onClick={() => editor.chain().focus().redo().run()}>↪</BoutonOutil>
        </>)}
        <div style={{ flex: 1 }} />
        <button onClick={() => setPlus((v) => !v)} aria-expanded={plus}
          style={{ fontSize: 12, color: plus ? "#534AB7" : "#666", background: plus ? "#EEEDFE" : "none", border: "none", borderRadius: 6, padding: "5px 9px", fontFamily: "inherit", cursor: "pointer" }}>
          {plus ? "Moins ▴" : "Plus ▾"}
        </button>
      </div>
      {plus && barreComplete}
    </>
  );
}

// ─── Composant : Panneau objectifs ───────────────────────────────────────────────

function PanneauObjectifs({ caractèresSession, motsChapitre, objectifJournalier, objectifChapitre, durée, couleur, onMàjObjectifs, mobile = false }) {
  const [édition, setÉdition] = useState(false);
  const [tempJ, setTempJ] = useState(objectifJournalier);
  const [tempC, setTempC] = useState(objectifChapitre);

  const rythme = durée > 60 ? Math.round((caractèresSession / (durée / 3600))) : null;
  const pctJour = Math.min(100, Math.round((caractèresSession / objectifJournalier) * 100));
  const pctChapitre = objectifChapitre > 0
    ? Math.min(100, Math.round((motsChapitre / objectifChapitre) * 100))
    : null;

  if (mobile && !édition) {
    return (
      <div style={{ borderTop: "0.5px solid #e5e5e5", padding: "4px 12px", background: "#fafafa", display: "flex", alignItems: "center", gap: 10, fontSize: 11, color: "#888", whiteSpace: "nowrap", overflow: "hidden", flexShrink: 0 }}>
        <span style={{ color: couleur, fontWeight: 500 }}>{caractèresSession.toLocaleString("fr-FR")} / {objectifJournalier.toLocaleString("fr-FR")} car.</span>
        {pctChapitre !== null && <span style={{ color: "#1D9E75" }}>Chap. {motsChapitre}/{objectifChapitre}</span>}
        <span>⏱ {formaterDurée(durée)}</span>
        <div style={{ flex: 1 }} />
        <button onClick={() => setÉdition(true)} aria-label="Objectifs" title="Objectifs" style={{ fontSize: 14, color: "#888", background: "none", border: "none", cursor: "pointer", padding: "2px 4px", fontFamily: "inherit" }}>⚙</button>
      </div>
    );
  }

  return (
    <div style={{
      borderTop: "0.5px solid #e5e5e5",
      padding: "8px 20px",
      background: "#fafafa",
      display: "flex", alignItems: "center", gap: 20, flexWrap: mobile ? "wrap" : "nowrap",
      fontSize: 12,
    }}>
      {/* CORRECTIF 28/07/2026 — l'étiquette "Session" laissait croire à un
          cumul journalier, alors que le compteur repart à zéro à chaque
          chapitre ouvert (constaté : 1137 affiché vs ~10 000 mots réels
          dans la journée). Libellé retenu : "Depuis l'ouverture" plutôt
          que "Ce chapitre" (option initialement envisagée), parce que la
          jauge "Chapitre" juste à côté affiche déjà le total de mots DU
          chapitre — deux étiquettes quasi identiques pour deux mesures
          différentes auraient recréé la confusion qu'on corrige. Le vrai
          cumul journalier viendra avec le chantier "suivi de sessions"
          Supabase, toujours à programmer. Correctif minimal : aucun
          changement de comportement, seulement d'honnêteté. */}
      {/* CORRECTIF 03/08/2026 — comptait en mots, alors que les seuils
          d'analyse du co-pilote (et la question "puis-je lancer une analyse
          maintenant ?") raisonnent tous en caractères. Bascule complète en
          caractères, objectif inclus (défaut 3000, ajustable via ⚙ Objectifs
          comme avant). */}
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 120 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}
          title="Caractères tapés depuis l'ouverture de ce chapitre dans l'éditeur — pas un cumul de la journée">
          <span style={{ color: "#999" }}>Depuis l'ouverture</span>
          <span style={{ color: couleur, fontWeight: 500 }}>{caractèresSession.toLocaleString("fr-FR")} / {objectifJournalier.toLocaleString("fr-FR")} caractères</span>
        </div>
        <div style={{ height: 3, background: "#e5e5e5", borderRadius: 4, overflow: "hidden" }}>
          <div style={{ width: `${pctJour}%`, height: "100%", background: couleur, borderRadius: 4, transition: "width 0.5s" }} />
        </div>
      </div>

      {/* Chapitre */}
      {pctChapitre !== null && (
        <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 120 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#999" }}>Chapitre</span>
            <span style={{ color: "#1D9E75", fontWeight: 500 }}>{motsChapitre} / {objectifChapitre}</span>
          </div>
          <div style={{ height: 3, background: "#e5e5e5", borderRadius: 4, overflow: "hidden" }}>
            <div style={{ width: `${pctChapitre}%`, height: "100%", background: "#1D9E75", borderRadius: 4 }} />
          </div>
        </div>
      )}

      {/* Durée + rythme */}
      <div style={{ color: "#999" }}>
        ⏱ {formaterDurée(durée)}
        {rythme && <span style={{ marginLeft: 8, color: "#bbb" }}>· {rythme.toLocaleString("fr-FR")} caractères/h</span>}
      </div>

      <div style={{ flex: 1 }} />

      {/* Édition objectifs */}
      {édition ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label style={{ color: "#999" }} title="Caractères ajoutés depuis que vous avez ouvert ce chapitre — pas un vrai jour calendaire">Cette session (caractères) :</label>
          <input type="number" value={tempJ} onChange={(e) => setTempJ(+e.target.value)}
            style={{ width: 74, padding: "2px 6px", border: "0.5px solid #e5e5e5", borderRadius: 6, fontSize: 12, fontFamily: "inherit" }} />
          <label style={{ color: "#999" }}>Mots dans ce chapitre :</label>
          <input type="number" value={tempC} onChange={(e) => setTempC(+e.target.value)}
            style={{ width: 64, padding: "2px 6px", border: "0.5px solid #e5e5e5", borderRadius: 6, fontSize: 12, fontFamily: "inherit" }} />
          <button onClick={() => { onMàjObjectifs(tempJ, tempC); setÉdition(false); }}
            style={{ fontSize: 11, color: "#fff", background: couleur, border: "none", borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontFamily: "inherit" }}>
            OK
          </button>
        </div>
      ) : (
        <button onClick={() => setÉdition(true)}
          style={{ fontSize: 11, color: "#999", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
          ⚙ Objectifs
        </button>
      )}
    </div>
  );
}

// ─── Composant : Panneau historique ──────────────────────────────────────────────
// MODIF 21/07/2026 : "Historique de session" renommé "Historique des versions" —
// ce n'est plus limité à la session en cours, c'est désormais permanent.

function PanneauHistorique({ historique, chargement, onRestaurer, onFermer, couleur, mobile }) {
  return (
    <div style={{
      ...(mobile
        ? { position: "fixed", top: 48, left: 0, right: 0, bottom: 0, zIndex: 60 }
        : { width: 260, borderLeft: "0.5px solid #e5e5e5" }),
      display: "flex", flexDirection: "column",
      background: "#fafafa", overflowY: "auto",
    }}>
      <div style={{
        padding: "12px 14px", borderBottom: "0.5px solid #e5e5e5",
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: "#555" }}>Historique des versions</span>
        <button onClick={onFermer} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, color: "#999" }}>×</button>
      </div>
      {chargement ? (
        <div style={{ padding: "20px 14px", color: "#bbb", fontSize: 12, textAlign: "center" }}>
          Chargement…
        </div>
      ) : historique.length === 0 ? (
        <div style={{ padding: "20px 14px", color: "#bbb", fontSize: 12, textAlign: "center" }}>
          Les versions apparaîtront ici au fil de l'écriture.
        </div>
      ) : (
        <div style={{ padding: "8px" }}>
          {historique.map((v) => (
            <div key={v.id} style={{
              padding: "8px 10px", borderRadius: 8, marginBottom: 4,
              border: "0.5px solid #e5e5e5", background: "#fff",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: "#999" }}>{v.horodatage}</span>
                <span style={{ fontSize: 11, color: couleur }}>{v.mots} mots</span>
              </div>
              <div style={{ fontSize: 11, color: "#777", marginBottom: 6, lineHeight: 1.4 }}>
                {v.aperçu}
              </div>
              <button onClick={() => onRestaurer(v.contenu)}
                style={{
                  fontSize: 11, color: couleur, background: `${couleur}15`,
                  border: "none", borderRadius: 6, padding: "3px 8px",
                  cursor: "pointer", fontFamily: "inherit",
                }}>
                Restaurer
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Composant : Indicateur de sauvegarde ────────────────────────────────────────

function IndicateurSauvegarde({ état, court = false }) {
  const configs = {
    sauvegardé: { couleur: "#1D9E75", label: "Sauvegardé", icone: "✓" },
    en_cours: { couleur: "#BA7517", label: "Modification…", icone: "●" },
    erreur: { couleur: "#E24B4A", label: "Erreur", icone: "✕" },
    echec: { couleur: "#D32F2F", label: "NON ENREGISTRÉ — ne rechargez pas", icone: "⚠" },
    conflit: { couleur: "#D32F2F", label: "CONFLIT — choisissez dans l'encadré", icone: "⚠" },
  };
  const c = configs[état] || configs.sauvegardé;
  return (
    <span title={c.label} style={{ fontSize: 11, color: c.couleur, display: "flex", alignItems: "center", gap: 4 }}>
      {c.icone}{court ? "" : ` ${c.label}`}
    </span>
  );
}

// ─── Composant principal : Éditeur ───────────────────────────────────────────────

export default function Editeur({
  voletReference = null,   // volet « Texte de référence » (JSX) affiché à gauche du texte
  nœud,                    // { id, titre, type, texte } — nœud actif
  projetCouleur = "#7F77DD",
  projetTitre = "",
  onSauvegarder,           // (nœudId, htmlContenu) => void — écrit en base, différé 2s
  onTexteChange,           // (nœudId, htmlContenu) => void — état local uniquement,
                           // immédiat, pour que le co-pilote IA voie le texte à jour
                           // sans attendre la sauvegarde différée. Correctif 16/07/2026 :
                           // avant, un texte tout juste collé pouvait déclencher à tort
                           // "Écrivez au moins 20 mots" si on cliquait "Analyser" avant
                           // la fin du délai de 2s de la sauvegarde.
  onSelectionChange,       // (texteSélectionné: string) => void — transmet la sélection
                           // de texte en cours dans l'éditeur, pour que le co-pilote IA
                           // puisse analyser uniquement le passage surligné plutôt que
                           // tout le chapitre. Ajouté le 16/07/2026.
  onRetour,                // () => void
  enregistrerLecteurLignes, // (fn | null) => void — fournit au Co-pilote une fonction qui rend le texte avec les numéros de ligne de la marge
  structureProjet = [],    // structure imbriquée du projet (Rechercher / remplacer dans tout le livre, 28/10/2026)
  onOuvrirNoeud,           // (nœudId) => void — ouvre un autre chapitre
  onEcrireAutreNoeud,      // async (nœudId, html) => { error } — écrit un autre chapitre (remplacement dans tout le livre)
  onRenommerNoeud,         // async (nœudId, titre) => { error } — renomme un chapitre / une partie (remplacement dans les titres)
  // Lecture seule forcée (16/09/2026, CGV art. 6) — abonnement annulé
  // depuis moins de 3 mois : les textes restent consultables/exportables,
  // mais ni modifiables ni importables. Voir abonnementsAPI.statutAccès
  // (api.js) et App.jsx, qui calcule cette valeur.
  lectureSeule = false,
  typeProjet = "non-fiction", // "fiction" | "non-fiction" — sert au Profil de lisibilité (récit ou non)
}) {
  const [modeFocus, setModeFocus] = useState(false);

  // Mobile (24/10/2026, retour de Joseph : « la mise en page sur le GSM laisse peu de place pour le texte ») : en-tête sur UNE ligne
  // (les actions secondaires sont derrière « ⋯ »), barre d'outils réduite à l'essentiel (le reste derrière « Plus »), pied de page
  // compact, marges du texte réduites. Même seuil que App.jsx (≤ 768 px).
  const [mobile, setMobile] = useState(() => typeof window !== "undefined" && window.innerWidth <= 768);
  const [actionsOuvertes, setActionsOuvertes] = useState(false);
  useEffect(() => {
    const f = () => setMobile(window.innerWidth <= 768);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const [formatRéférence, setFormatRéférence] = useState("a4");
  // « Vue page » (28/10/2026) : le texte s'affiche sur une feuille aux limites visibles, marges de l'export Word en pointillés.
  const [vuePage, setVuePage] = useState(() => { try { return localStorage.getItem("cursus-vue-page") !== "0"; } catch { return true; } });
  const basculerVuePage = () => setVuePage((v) => { try { localStorage.setItem("cursus-vue-page", v ? "0" : "1"); } catch { /* sans stockage */ } return !v; });
  const pageVisible = vuePage && !mobile && !modeFocus;
  const [questionOuverte, setQuestionOuverte] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [requeteRecherche, setRequeteRecherche] = useState("");
  const [rechercheSouple, setRechercheSouple] = useState(null); // null = ne pas toucher aux boutons « Ignorer… » de l'auteur·ice // « voir dans le texte » : extrait retrouvé seulement en ignorant ponctuation et espaces
  const [demandeRecherche, setDemandeRecherche] = useState(0); // +1 à chaque « voir dans le texte » : le panneau repasse sur « Ce chapitre » même s'il était resté sur « Atteindre » ou « Tout le livre »
  const nœudIdVueRef = useRef(nœud?.id);
  nœudIdVueRef.current = nœud?.id;
  const [selectionQuestion, setSelectionQuestion] = useState("");
  const [voirHistorique, setVoirHistorique] = useState(false);
  const [texteCopié, setTexteCopié] = useState(false);
  // Correction rapide (22/10/2026) — voir CorrectionRapide.jsx.
  const [correctionOuverte, setCorrectionOuverte] = useState(false);
  const [vérificationOuverte, setVérificationOuverte] = useState(false);
  const [avisOuvert, setAvisOuvert] = useState(false);
  const [nettoyageOuvert, setNettoyageOuvert] = useState(false);
  // Styles du projet (28/10/2026) — galerie « à la Word » : chargés par projet, injectés sous forme de
  // feuille de style APRÈS celle de l'éditeur (voir src/lib/stylesProjet.js).
  const [galerieOuverte, setGalerieOuverte] = useState(false);
  const [stylesProjet, setStylesProjet] = useState({});
  const projetIdStyles = nœud?.projet_id || null;
  // Marges réglées sur la règle (cm, par format) ; sinon celles du format d'export.
  const margesFormat = margesReglees(stylesProjet, formatRéférence);
  const largeurPage = FORMATS_RÉFÉRENCE[formatRéférence].largeurPx + 2 * FORMATS_RÉFÉRENCE[formatRéférence].margePx;
  const gauchePx = margesFormat.gauche ? margesFormat.gauche * PX_PAR_CM : FORMATS_RÉFÉRENCE[formatRéférence].margePx;
  const droitePx = margesFormat.droite ? margesFormat.droite * PX_PAR_CM : FORMATS_RÉFÉRENCE[formatRéférence].margePx;
  const [erreurRègle, setErreurRègle] = useState(null);
  const [retraitCurseur, setRetraitCurseur] = useState({ gauche: 0, premiere: null, droite: 0, tabs: null });
  // `fin` = relâché : enregistrement en base (pendant le glissement, seulement l'aperçu).
  const changerRègle = (changement, fin) => {
    const { margeGauche, margeDroite, ...bloc } = changement;
    // Retraits et taquets : réglages du/des PARAGRAPHE(S) sélectionné(s) seulement (celui du livre se règle dans « Styles »).
    if (Object.keys(bloc).length) {
      editor?.commands.setMiseEnFormeBloc(bloc);
      if (margeGauche === undefined && margeDroite === undefined) return;
    }
    const marges = {};
    if (margeGauche !== undefined) marges.gauche = margeGauche;
    if (margeDroite !== undefined) marges.droite = margeDroite;
    const suivant = { ...stylesProjet };
    if (Object.keys(marges).length) suivant.page = { ...(stylesProjet.page || {}), [formatRéférence]: { ...margesFormat, ...marges } };
    const propre = nettoyerStyles(suivant);
    setStylesProjet(propre);
    if (!fin || !projetIdStyles) return;
    stylesProjetAPI.enregistrer(projetIdStyles, propre).then(({ error }) => {
      if (error) { journaliserErreur("Editeur:règle", `${error.message} (code ${error.code || "?"})`, projetIdStyles); setErreurRègle("Réglage non enregistré (" + error.message + ")"); }
      else setErreurRègle(null);
    });
  };
  const [entetesOuvert, setEntetesOuvert] = useState(false);
  const [statsOuvert, setStatsOuvert] = useState(false);
  const [photoOuverte, setPhotoOuverte] = useState(false);
  const [profilOuvert, setProfilOuvert] = useState(false);
  // Lecture à voix haute (01/10/2026) — voir lib/lectureVoix.js.
  // "arrêté" | "lecture" | "pause".
  const [étatLecture, setÉtatLecture] = useState("arrêté");
  const [erreurLecture, setErreurLecture] = useState(null);
  // Solde mensuel de lecture (quota du palier + crédits) — voir lire-texte.
  const [solde, setSolde] = useState(null);
  const rafraîchirSolde = useCallback(() => { soldeVoix().then(setSolde); }, []);
  useEffect(() => { rafraîchirSolde(); }, [rafraîchirSolde]);
  const [progressionLecture, setProgressionLecture] = useState(null);
  // Voix/vitesse "pro" (OpenAI) remplaçant la voix du navigateur, jugée
  // "vraiment nulle" par Joseph — préférence mémorisée par appareil, pas
  // besoin de la rechoisir à chaque session.
  const [voixLecture, setVoixLecture] = useState(() => localStorage.getItem("cursus-voix-lecture") || "nova");
  const [vitesseLecture, setVitesseLecture] = useState(() => Number(localStorage.getItem("cursus-vitesse-lecture")) || 1);
  useEffect(() => { localStorage.setItem("cursus-voix-lecture", voixLecture); }, [voixLecture]);
  useEffect(() => { localStorage.setItem("cursus-vitesse-lecture", String(vitesseLecture)); }, [vitesseLecture]);
  const [historique, setHistorique] = useState([]);
  const [chargementHistorique, setChargementHistorique] = useState(false);
  const [statutSauvegarde, setStatutSauvegarde] = useState("sauvegardé");
  // CORRECTIF 03/08/2026 : objectif journalier repensé en CARACTÈRES (avant :
  // mots) — "Depuis l'ouverture" suit désormais la même unité. Défaut
  // approximatif équivalent (500 mots ≈ 3000 caractères en français).
  const [objectifJournalier, setObjectifJournalier] = useState(3000);
  const [objectifChapitre, setObjectifChapitre] = useState(0);
  const [motsSession, setMotsSession] = useState(0);
  const [caractèresSession, setCaractèresSession] = useState(0);
  const [duréeSession, setDuréeSession] = useState(0);
  const motsInitiaux = useRef(compterMots(nœud?.texte || ""));
  const caractèresInitiaux = useRef(compterCaractères(nœud?.texte || ""));
  const timerSauvegarde = useRef(null);
  const timerSession = useRef(null);
  const contenuRef = useRef(nœud?.texte || "");
  // Texte que la BASE a confirmé pour ce chapitre : seul un texte différent justifie une écriture (avant, une écriture forcée toutes les 30 s
  // réécrivait le texte chargé même inchangé — une fenêtre restée ouverte sur l'ancien texte pouvait écraser le travail fait ailleurs).
  const dernierEnregistréHtml = useRef(nœud?.texte || "");
  const enregistrerRef = useRef(null);
  // Détection de conflit (03/11/2026) : `versionConnue` = `mis_a_jour` du chapitre tel que cet écran le connaît. L'écriture est refusée si le compte
  // contient un AUTRE texte (modifié depuis un autre appareil / onglet) ; rien n'est écrasé sans choix.
  const versionConnue = useRef(nœud?.mis_a_jour);
  const enConflit = useRef(false);
  const [conflit, setConflit] = useState(null); // { theirs, mine, mis_a_jour, auto }
  const timerBrouillon = useRef(null);
  const [brouillonTrouvé, setBrouillonTrouvé] = useState(null);
  // Mots du dernier instantané connu pour CE nœud — sert à décider si un
  // nouvel instantané mérite d'être créé (seuil de 50 mots de différence).
  // Utilise une ref (pas un state) pour rester lisible de façon synchrone
  // dans le callback différé de sauvegarde, sans dépendre d'une closure
  // React potentiellement obsolète. Ajouté 21/07/2026.
  const dernierMotsHistoriqueRef = useRef(null);
  const dernierInstantanéTemps = useRef(0);
  const dernierInstantanéHtml = useRef(null);
  // Numéros de ligne — ajouté 24/07/2026.
  const wrapperLigneRef = useRef(null);
  const [numérosDeLigne, setNumérosDeLigne] = useState([]);
  const [listeNotes, setListeNotes] = useState([]);
  const [sautsDePage, setSautsDePage] = useState([]);

  // Injecter les styles TipTap une seule fois
  useEffect(() => {
    if (!document.getElementById("atelier-editeur-styles")) {
      const style = document.createElement("style");
      style.id = "atelier-editeur-styles";
      style.textContent = STYLES_EDITEUR;
      document.head.appendChild(style);
    }
  }, []);

  useEffect(() => {
    setStylesProjet({});
    if (!projetIdStyles) return;
    let annulé = false;
    stylesProjetAPI.lire(projetIdStyles).then(({ data, error }) => {
      if (error) { console.error("[styles_projet] lecture impossible :", error); return; }
      if (!annulé && data) setStylesProjet(data);
    });
    return () => { annulé = true; };
  }, [projetIdStyles]);

  useEffect(() => {
    let balise = document.getElementById("atelier-editeur-styles-projet");
    if (!balise) {
      balise = document.createElement("style");
      balise.id = "atelier-editeur-styles-projet";
      document.head.appendChild(balise);
    }
    balise.textContent = cssDesStyles(stylesProjet);
  }, [stylesProjet]);
  useEffect(() => () => { document.getElementById("atelier-editeur-styles-projet")?.remove(); }, []);

  // Chronomètre de session
  useEffect(() => {
    timerSession.current = setInterval(() => {
      setDuréeSession((d) => d + 1);
    }, 1000);
    return () => clearInterval(timerSession.current);
  }, []);

  // Raccourci clavier F11 pour mode focus
  useEffect(() => {
    const handler = (e) => { if (e.key === "F11") { e.preventDefault(); setModeFocus((f) => !f); } };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Charge l'historique de versions DEPUIS SUPABASE pour le nœud ouvert, et
  // le recharge intégralement à chaque changement de chapitre — ce qui
  // corrige au passage l'ancienne fuite où l'historique d'un chapitre
  // précédent pouvait rester affiché en ouvrant un nouveau chapitre.
  // Ajouté 21/07/2026 (remplace le useState local, perdu au rechargement).
  useEffect(() => {
    let annulé = false;
    setHistorique([]);
    dernierMotsHistoriqueRef.current = null;
    if (!nœud?.id) return;

    setChargementHistorique(true);
    supabase
      .from("versions_noeuds")
      .select("id, contenu, mots, apercu, created_at")
      .eq("noeud_id", nœud.id)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (annulé) return;
        setChargementHistorique(false);
        if (error) {
          journaliserErreur("Editeur:chargerHistorique", error.message, nœud.id);
          return;
        }
        const versions = (data || []).map((v) => ({
          id: v.id,
          contenu: v.contenu,
          mots: v.mots,
          aperçu: v.apercu,
          horodatage: formaterDateHeure(v.created_at),
        }));
        setHistorique(versions);
        dernierMotsHistoriqueRef.current = versions.length > 0 ? versions[0].mots : null;
      });

    return () => { annulé = true; };
  }, [nœud?.id]);

  // Enregistrement du texte en base AVEC contrôle (03/11/2026) : l'échec était ignoré et l'écran disait « Sauvegardé ». Trois essais espacés ;
  // si la base refuse toujours, l'indicateur devient rouge, l'incident est journalisé, et la copie locale (brouillonLocal.js) reste disponible.
  enregistrerRef.current = async (id, html) => {
    const attentes = [2000, 5000, 10000];
    for (let essai = 0; essai <= attentes.length; essai++) {
      if (enConflit.current) return false; // en attente du choix de l'auteur·ice : on n'écrit rien
      let r;
      try { r = await onSauvegarder?.(id, html, { version: versionConnue.current, texteConnu: dernierEnregistréHtml.current }); } catch (e) { r = { error: e }; }
      if (r?.conflit) {
        enConflit.current = true;
        setConflit({ theirs: r.conflit.texte, mine: html, mis_a_jour: r.conflit.mis_a_jour });
        setStatutSauvegarde("conflit");
        journaliserErreur("Editeur:conflit", `Texte modifié ailleurs (compte : ${compterMots(r.conflit.texte)} mots, ici : ${compterMots(html)} mots)`, id);
        return false;
      }
      if (!r?.error) {
        if (r?.version) versionConnue.current = r.version;
        dernierEnregistréHtml.current = html;
        confirmerBrouillon(id, html);
        setStatutSauvegarde(contenuRef.current === html ? "sauvegardé" : "en_cours");
        return true;
      }
      setStatutSauvegarde("echec");
      journaliserErreur("Editeur:sauvegardeTexte", r.error.message || JSON.stringify(r.error), id);
      if (essai < attentes.length) await new Promise((ok) => setTimeout(ok, attentes[essai]));
    }
    return false;
  };

  // Initialisation de l'éditeur TipTap
  const editor = useEditor({
    editable: !lectureSeule,
    extensions: [
      StarterKit.configure({
        history: { depth: 100 },
        heading: { levels: [1, 2, 3, 4, 5, 6] },
      }),
      Note,
      RechercheDansTexte,
      Typography,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      // multicolor (16/09/2026, liste d'attente #2) — permet de choisir la
      // couleur du surlignage sur une sélection, plutôt qu'une seule
      // couleur fixe pour tout le texte. Voir le sélecteur de couleur dans
      // la barre d'outils, juste après ce bouton.
      Highlight.configure({ multicolor: true }),
      // Couleur de police (18/09/2026, suite liste d'attente #2) — demandée
      // explicitement après le surlignage : TextStyle avant Color, c'est
      // Color qui a besoin du mark "textStyle" pour porter l'attribut CSS
      // color (voir doc TipTap, Color ne fonctionne pas seul).
      TextStyle,
      Color,
      // Police, taille, indice/exposant, interligne, retrait (28/10/2026, demande de Joseph :
      // « comme dans Word ») — voir src/lib/miseEnFormeEditeur.js. Après TextStyle : police et
      // taille sont portées par la même marque que la couleur.
      PoliceEtTaille,
      Indice,
      Exposant,
      MiseEnFormeParagraphe,
      Tabulation,
      SautDePage,
      // Images (24/09/2026, demande de Joseph : "pouvoir intégrer des
      // schémas ou des photos dans le texte, dans CursEdit") — phase 1
      // (insertion + affichage) uniquement : le pipeline d'analyse
      // (extraireTexte dans CopiloteIA.jsx) continue de tout aplatir en
      // texte brut, une image insérée est donc invisible pour l'IA à ce
      // stade — une vraie lecture par IA (mode vision de Claude) est un
      // chantier séparé, plus coûteux, pas encore fait.
      Image.configure({ inline: false, allowBase64: false }),
      CharacterCount,
      Placeholder.configure({
        placeholder: ({ node }) => {
          if (node.type.name === "heading") return "Titre du chapitre…";
          return "Commencez à écrire ici… (F11 pour le mode focus)";
        },
      }),
    ],
    content: nœud?.texte || "",
    onSelectionUpdate: ({ editor }) => {
      const { from, to } = editor.state.selection;
      if (from === to) {
        onSelectionChange?.("");
      } else {
        const texte = editor.state.doc.textBetween(from, to, " ");
        onSelectionChange?.(texte);
      }
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      contenuRef.current = html;

      // Transmission immédiate au parent (état local, pas d'écriture en base) —
      // pour que le co-pilote IA voie toujours le texte réel de l'éditeur,
      // sans attendre les 2s de la sauvegarde différée ci-dessous.
      onTexteChange?.(nœud.id, html);

      // Mise à jour du compteur de mots de session
      const motsTotaux = compterMots(html);
      setMotsSession(Math.max(0, motsTotaux - motsInitiaux.current));
      const caractèresTotaux = compterCaractères(html);
      setCaractèresSession(Math.max(0, caractèresTotaux - caractèresInitiaux.current));

      // Indicateur "modification en cours"
      setStatutSauvegarde("en_cours");

      // Copie locale (filet de sécurité), écrite 0,8 s après la dernière frappe ; supprimée seulement quand la base a confirmé ce texte.
      clearTimeout(timerBrouillon.current);
      timerBrouillon.current = setTimeout(() => ecrireBrouillon(nœud.id, html), 800);

      // Sauvegarde différée (debounce 2s)
      clearTimeout(timerSauvegarde.current);
      timerSauvegarde.current = setTimeout(async () => {
        const enregistré = await enregistrerRef.current(nœud.id, html);
        if (!enregistré) return; // pas d'instantané d'historique si le texte lui-même n'a pas pu être enregistré

        // Instantané d'historique — MODIF 21/07/2026 : écrit désormais dans
        // Supabase (table versions_noeuds) au lieu d'un simple état local.
        // Seuil de 50 mots de différence conservé (évite de créer un
        // instantané à chaque frappe), mais plus de plafond arbitraire à
        // 20 versions : l'historique est désormais permanent, comme
        // demandé.
        const motsCourants = compterMots(html);
        const dernierConnu = dernierMotsHistoriqueRef.current;
        const diffMots = dernierConnu === null ? motsCourants : Math.abs(motsCourants - dernierConnu);
        // 24/10/2026 : en plus du seuil de 50 mots, un instantané toutes les 5 min
        // si le texte a changé (une suppression de quelques lignes restait sinon
        // introuvable dans l'historique).
        const récent = Date.now() - dernierInstantanéTemps.current < 5 * 60 * 1000;
        if (dernierConnu !== null && diffMots < 50 && (récent || html === dernierInstantanéHtml.current)) return;
        dernierInstantanéTemps.current = Date.now();
        dernierInstantanéHtml.current = html;

        const apercu = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) + "…";
        const { data, error } = await supabase
          .from("versions_noeuds")
          .insert({ noeud_id: nœud.id, contenu: html, mots: motsCourants, apercu })
          .select()
          .single();

        if (error) {
          journaliserErreur("Editeur:snapshotHistorique", error.message, nœud.id);
          return; // le texte est déjà sauvegardé (onSauvegarder ci-dessus) ; seul l'instantané a échoué
        }

        dernierMotsHistoriqueRef.current = motsCourants;
        setHistorique((prev) => [{
          id: data.id,
          contenu: data.contenu,
          mots: data.mots,
          aperçu: data.apercu,
          horodatage: formaterDateHeure(data.created_at),
        }, ...prev]);
      }, 2000);
    },
  });

  // Barre / ruban « Accueil » : visent le volet « Texte de référence » quand c'est lui qui a le curseur (04/12/2026),
  // sinon le chapitre. Retour au chapitre seulement quand on y reprend le focus (cliquer un bouton fait perdre le focus au volet).
  const [refVoletEd, setRefVoletEd] = useState(() => lireReference()?.editor || null);
  const [editeurVolet, setEditeurVolet] = useState(null);
  const [, forcerBarre] = useState(0);
  useEffect(() => abonnerReference(() => setRefVoletEd(lireReference()?.editor || null)), []);
  useEffect(() => {
    const ev = refVoletEd;
    if (!ev) { setEditeurVolet(null); return undefined; }
    const prendre = () => setEditeurVolet(ev);
    const rafraichir = () => forcerBarre((n) => n + 1);
    ev.on("focus", prendre); ev.on("transaction", rafraichir);
    return () => { ev.off("focus", prendre); ev.off("transaction", rafraichir); };
  }, [refVoletEd]);
  useEffect(() => {
    if (!editor) return undefined;
    const reprendre = () => setEditeurVolet(null);
    editor.on("focus", reprendre);
    return () => editor.off("focus", reprendre);
  }, [editor]);
  const editeurBarre = editeurVolet && !editeurVolet.isDestroyed ? editeurVolet : editor;
  const editeurBarreRef = useRef(editeurBarre);
  editeurBarreRef.current = editeurBarre;
  // Outils du ruban qui peuvent viser le volet de référence (04/12/2026) : la cible est figée à l'ouverture de l'outil.
  const [cibleOutil, setCibleOutil] = useState(null);
  const viseVolet = () => { const ed = editeurBarreRef.current; setCibleOutil(ed && ed !== editor ? { ed, id: lireReference()?.id || null } : null); };
  const edOutil = cibleOutil && !cibleOutil.ed.isDestroyed ? cibleOutil.ed : editor;
  const idOutil = cibleOutil && !cibleOutil.ed.isDestroyed && cibleOutil.id ? cibleOutil.id : nœud?.id;
  // Retrait du paragraphe sous le curseur (pour placer le triangle de la règle) : lui-même, sinon celui du style Normal.
  useEffect(() => {
    if (!editor) return;
    const lire = () => {
      const a = editor.state.selection.$from.parent.attrs || {};
      setRetraitCurseur({ gauche: (a.indent || 0) * PAS_RETRAIT_CM, premiere: a.firstLine ?? null, droite: a.indentRight || 0, tabs: a.tabs || null });
    };
    lire();
    editor.on("selectionUpdate", lire);
    editor.on("update", lire);
    return () => { editor.off("selectionUpdate", lire); editor.off("update", lire); };
  }, [editor]);

  // Question rapide (Ctrl+K) : la sélection courante est proposée comme pièce jointe facultative.
  const ouvrirQuestion = () => {
    const { from, to } = editor?.state?.selection || { from: 0, to: 0 };
    setSelectionQuestion(to > from ? editor.state.doc.textBetween(from, to, " ") : "");
    setQuestionOuverte(true);
  };
  const ouvrirQuestionRef = useRef(ouvrirQuestion);
  ouvrirQuestionRef.current = ouvrirQuestion;
  // Rechercher / remplacer (Ctrl+F, Ctrl+H) : la sélection courante (courte, sur une ligne) devient la requête.
  const [porteeRecherche, setPorteeRecherche] = useState("chapitre"); // "chapitre" | "atteindre" (Ctrl+G)
  const ouvrirRecherche = (portee = "chapitre") => {
    const { from, to } = editor?.state?.selection || { from: 0, to: 0 };
    const sel = to > from ? editor.state.doc.textBetween(from, to, " ") : "";
    if (sel && sel.length <= 80 && portee !== "atteindre") setRequeteRecherche(sel);
    setPorteeRecherche(typeof portee === "string" ? portee : "chapitre");
    setRechercheSouple(null); setDemandeRecherche((d) => d + 1); // panneau déjà ouvert (autre onglet) : il revient sur l'onglet demandé
    setRechercheOuverte(true);
  };
  // « Atteindre » une ligne (numéros de la marge gauche) : « 12 » ou « +3 » / « −2 » depuis le curseur.
  const atteindreLigne = (saisie) => {
    if (!editor || !wrapperLigneRef.current || !numérosDeLigne.length) return { ok: false, message: "Aucune ligne." };
    const s = String(saisie ?? "").trim(); const n = parseInt(s.replace(/[+\-−\s]/g, ""), 10);
    if (!Number.isFinite(n)) return { ok: false, message: "Indiquez un nombre (ex. 12, +3 ou −2)." };
    const hautWrapper = wrapperLigneRef.current.getBoundingClientRect().top;
    let idx = n - 1;
    if (/^[+\-−]/.test(s)) {
      const topCurseur = editor.view.coordsAtPos(editor.state.selection.from).top - hautWrapper;
      const courant = numérosDeLigne.reduce((k, l, i) => (l.top <= topCurseur + 4 ? i : k), 0);
      idx = courant + (/^[\-−]/.test(s) ? -n : n);
    }
    if (idx < 0 || idx >= numérosDeLigne.length) return { ok: false, message: `Il y a ${numérosDeLigne.length} lignes dans ce chapitre (de 1 à ${numérosDeLigne.length}).` };
    const rect = editor.view.dom.getBoundingClientRect();
    const r = editor.view.posAtCoords({ left: rect.left + 12, top: hautWrapper + numérosDeLigne[idx].top + 6 });
    if (!r) return { ok: false, message: "Ligne introuvable (faites défiler le texte puis réessayez)." };
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, r.pos)).scrollIntoView());
    editor.view.focus();
    return { ok: true, message: `Ligne ${idx + 1} sur ${numérosDeLigne.length}.` };
  };
  // Numéro de ligne (celui de la marge) où se trouve une position du texte — pour la liste des résultats de la recherche.
  const ligneDePos = (pos) => {
    if (!editor || !wrapperLigneRef.current || !numérosDeLigne.length) return null;
    try {
      const top = editor.view.coordsAtPos(pos).top - wrapperLigneRef.current.getBoundingClientRect().top;
      return numérosDeLigne.reduce((k, l, i) => (l.top <= top + 4 ? i : k), 0) + 1;
    } catch { return null; }
  };
  // Texte du chapitre où chaque ligne affichée porte son numéro de marge : « [L12] … » (pour le Co-pilote, 03/11/2026). null si non mesurable.
  const texteNuméroté = () => {
    if (!editor || !wrapperLigneRef.current || !numérosDeLigne.length || editor.view.dom.offsetParent === null) return null;
    const haut = wrapperLigneRef.current.getBoundingClientRect().top;
    const n = numérosDeLigne.length; const lignes = new Map(); let ligne = 0;
    editor.state.doc.descendants((noeud, pos) => {
      if (!noeud.isTextblock) return true;
      noeud.forEach((enfant, decalage) => {
        if (!enfant.isText) return;
        const debut = pos + 1 + decalage; const re = /\S+\s*/g; let m;
        while ((m = re.exec(enfant.text))) {
          let top; try { top = editor.view.coordsAtPos(debut + m.index).top - haut; } catch { continue; }
          while (ligne + 1 < n && numérosDeLigne[ligne + 1].top <= top + 4) ligne++;
          lignes.set(ligne, (lignes.get(ligne) || "") + m[0]);
        }
      });
      return false;
    });
    if (!lignes.size) return null;
    return [...lignes.entries()].sort((a, b) => a[0] - b[0]).map(([i, t]) => `[L${i + 1}] ${t.replace(/\s+$/, "")}`).join("\n");
  };
  useEffect(() => { enregistrerLecteurLignes?.(texteNuméroté); return () => enregistrerLecteurLignes?.(null); });
  const ouvrirRechercheRef = useRef(ouvrirRecherche);
  ouvrirRechercheRef.current = ouvrirRecherche;
  useEffect(() => {
    const touche = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); ouvrirQuestionRef.current(); }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key.toLowerCase() === "f" || e.key.toLowerCase() === "h")) { e.preventDefault(); ouvrirRechercheRef.current("chapitre"); }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "g") { e.preventDefault(); ouvrirRechercheRef.current("atteindre"); }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);

  // CHANGEMENT DE CHAPITRE SANS REMONTAGE (29/11/2026). `useEditor({ content })` ne lit le texte qu'à la CRÉATION de l'éditeur ; or « voir dans le texte »,
  // « Atteindre un chapitre » et les résultats de « Tout le livre » ne font que changer `nœudActifId` dans App (le panneau Rechercher doit rester ouvert) :
  // l'éditeur continuait d'afficher l'ANCIEN chapitre, d'où « Aucun résultat » et « cette fenêtre ne mène jamais à rien ». Ici : le chapitre quitté est enregistré
  // s'il a du texte non confirmé, le nouveau texte est chargé, et l'état de l'éditeur est recréé (historique Annuler vidé : un Ctrl+Z ne doit jamais réinjecter le
  // texte d'un autre chapitre). DÉCLARÉ AVANT les effets qui réinitialisent `dernierEnregistréHtml` / `versionConnue` pour le nouveau chapitre.
  const idAffiché = useRef(nœud?.id);
  useEffect(() => {
    if (!editor || editor.isDestroyed || !nœud?.id || idAffiché.current === nœud.id) return;
    const idQuitté = idAffiché.current;
    if (idQuitté && contenuRef.current && contenuRef.current !== dernierEnregistréHtml.current) {
      try { ecrireBrouillon(idQuitté, contenuRef.current); enregistrerRef.current?.(idQuitté, contenuRef.current); } catch { /* la copie locale reste disponible */ }
    }
    idAffiché.current = nœud.id;
    const html = nœud.texte || "";
    const rechercheEnCours = etatRecherche(editor); // recréer l'état efface le surlignage : on le réapplique sur le nouveau texte
    editor.commands.setContent(html, false);
    editor.view.updateState(EditorState.create({ doc: editor.state.doc, plugins: editor.state.plugins }));
    if (rechercheEnCours?.requete) majRecherche(editor, rechercheEnCours.requete, rechercheEnCours.options, 0);
    editor.view.dispatch(editor.state.tr.setMeta("addToHistory", false)); // réveille les écouteurs (« transaction ») : lignes, statistiques, panneau Rechercher
    contenuRef.current = html;
    try { let el = editor.view.dom.parentElement; while (el && el !== document.body) { if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) { el.scrollTop = 0; break; } el = el.parentElement; } } catch { /* sans conséquence */ }
  }, [editor, nœud?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sauvegarde automatique forcée toutes les 30s
  useEffect(() => {
    const interval = setInterval(() => {
      // Seulement si le texte a CHANGÉ depuis la dernière confirmation de la base (ou si le dernier essai a échoué).
      if (contenuRef.current && editor && contenuRef.current !== dernierEnregistréHtml.current) {
        enregistrerRef.current?.(nœud?.id, contenuRef.current);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [editor, nœud?.id]);

  // Chapitre ouvert : le « texte confirmé » est celui de la base ; une copie locale différente (travail non enregistré avant un rechargement)
  // est proposée à la récupération.
  useEffect(() => {
    if (!nœud?.id) return;
    dernierEnregistréHtml.current = nœud.texte || "";
    versionConnue.current = nœud.mis_a_jour;
    enConflit.current = false;
    setConflit(null);
    const b = lireBrouillon(nœud.id);
    if (b && b.html !== (nœud.texte || "")) setBrouillonTrouvé(b);
    else { setBrouillonTrouvé(null); if (b) oublierBrouillon(nœud.id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nœud?.id]);

  // Retour sur l'écran (onglet réactivé, fenêtre refocalisée) : le chapitre a-t-il été modifié ailleurs entre-temps ?
  //  - rien de non enregistré ici → on charge simplement la version du compte (avec un avis) ;
  //  - du texte non enregistré ici ET un autre texte sur le compte → conflit, à trancher par l'auteur·ice.
  const dernierControle = useRef(0);
  useEffect(() => {
    const verifier = async () => {
      if (document.visibilityState === "hidden" || !editor || !nœud?.id || enConflit.current) return;
      if (Date.now() - dernierControle.current < 5000) return;
      dernierControle.current = Date.now();
      const { data } = await nœudsAPI.lireTexteEtVersion(nœud.id);
      if (!data || enConflit.current || data.mis_a_jour === versionConnue.current) return;
      const theirs = data.texte || "";
      const mine = contenuRef.current;
      if (theirs === mine) { versionConnue.current = data.mis_a_jour; dernierEnregistréHtml.current = theirs; return; }
      if (mine === dernierEnregistréHtml.current) {
        // Rien de non enregistré ici : on adopte la version du compte (l'ancienne reste dans l'historique).
        try { await instantané("Avant mise à jour depuis un autre appareil", mine); } catch { /* sans historique */ }
        editor.commands.setContent(theirs, false);
        contenuRef.current = theirs; dernierEnregistréHtml.current = theirs; versionConnue.current = data.mis_a_jour;
        onTexteChange?.(nœud.id, theirs);
        oublierBrouillon(nœud.id);
        setConflit({ theirs, mine, mis_a_jour: data.mis_a_jour, auto: true });
      } else {
        enConflit.current = true;
        setConflit({ theirs, mine, mis_a_jour: data.mis_a_jour });
        setStatutSauvegarde("conflit");
      }
    };
    window.addEventListener("focus", verifier);
    document.addEventListener("visibilitychange", verifier);
    return () => { window.removeEventListener("focus", verifier); document.removeEventListener("visibilitychange", verifier); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, nœud?.id]);

  // Quitter / recharger la page avec du texte non enregistré : le navigateur demande confirmation (et on tente un dernier enregistrement).
  const statutRef = useRef(statutSauvegarde);
  statutRef.current = statutSauvegarde;
  useEffect(() => {
    const avant = (e) => {
      if (statutRef.current !== "sauvegardé") { e.preventDefault(); e.returnValue = ""; }
      if (contenuRef.current !== dernierEnregistréHtml.current) { ecrireBrouillon(nœud?.id, contenuRef.current); enregistrerRef.current?.(nœud?.id, contenuRef.current); }
    };
    const masquee = () => {
      if (document.visibilityState === "hidden" && contenuRef.current !== dernierEnregistréHtml.current) { ecrireBrouillon(nœud?.id, contenuRef.current); enregistrerRef.current?.(nœud?.id, contenuRef.current); }
    };
    window.addEventListener("beforeunload", avant);
    document.addEventListener("visibilitychange", masquee);
    return () => { window.removeEventListener("beforeunload", avant); document.removeEventListener("visibilitychange", masquee); };
  }, [nœud?.id]);

  // Réinitialise la sélection transmise au co-pilote quand on change de
  // chapitre — sinon une sélection faite dans un chapitre précédent resterait
  // affichée comme active dans le nouveau, à tort.
  useEffect(() => {
    onSelectionChange?.("");
    return () => onSelectionChange?.("");
  }, [nœud?.id]);

  const motsChapitre = editor ? compterMots(editor.getHTML()) : 0;

  // Recalcule les numéros de ligne — sur chaque modification du texte, à
  // chaque redimensionnement de fenêtre (le retour à la ligne automatique
  // change avec la largeur disponible), et au changement de mode focus
  // (la taille de police change). Ajouté 24/07/2026.
  const recalculerNumérosDeLigne = useCallback(() => {
    if (!editor || !wrapperLigneRef.current) return;
    const topWrapper = wrapperLigneRef.current.getBoundingClientRect().top;
    const lignes = calculerNumérosDeLigne(editor.view.dom, topWrapper);
    setNumérosDeLigne(lignes);

    // Sauts de page — mêmes mesures que les lignes, divisées par la hauteur
    // de page utile du format choisi (hauteur totale moins marges haut/bas).
    // Ajouté 24/07/2026.
    const hauteurPage = FORMATS_RÉFÉRENCE[formatRéférence].hauteurPx;
    const hauteurTotale = lignes.length ? lignes[lignes.length - 1].top + 30 : 0;
    const nombrePages = hauteurTotale > 0 ? Math.ceil(hauteurTotale / hauteurPage) : 1;
    const sauts = Array.from({ length: Math.max(0, nombrePages - 1) }, (_, i) => ({
      top: (i + 1) * hauteurPage,
      pageSuivante: i + 2,
    }));
    setSautsDePage(sauts);

    // Liste des notes du chapitre, dans l'ordre d'apparition. Ajouté 24/07/2026.
    const notes = [];
    editor.state.doc.descendants((n) => {
      if (n.type.name === "note") notes.push({ id: notes.length + 1, texte: n.attrs.texte });
    });
    setListeNotes(notes);
  }, [editor, formatRéférence]);

  useEffect(() => {
    if (!editor) return;
    recalculerNumérosDeLigne();
    editor.on("update", recalculerNumérosDeLigne);
    return () => editor.off("update", recalculerNumérosDeLigne);
  }, [editor, recalculerNumérosDeLigne]);

  useEffect(() => {
    let timer;
    const surRedimensionnement = () => {
      clearTimeout(timer);
      timer = setTimeout(recalculerNumérosDeLigne, 150);
    };
    window.addEventListener("resize", surRedimensionnement);
    return () => { window.removeEventListener("resize", surRedimensionnement); clearTimeout(timer); };
  }, [recalculerNumérosDeLigne]);

  // Lecture seule (16/09/2026) — `editable` passé à useEditor() n'est lu
  // qu'à la création de l'éditeur, pas réactif tout seul si `lectureSeule`
  // change ensuite (ex. le statut d'abonnement arrive après le premier
  // rendu, voir App.jsx). editor.setEditable() le met à jour dynamiquement.
  useEffect(() => {
    editor?.setEditable(!lectureSeule);
  }, [editor, lectureSeule]);

  // Insertion d'un texte du Co-pilote dans le chapitre (15/11/2026) : événement `cursus-inserer-texte` { texte, ok } émis par le bouton
  // « Insérer dans le texte » des réponses du Co-pilote. Le texte est ajouté APRÈS la sélection / au curseur (jamais à la place d'un passage),
  // en paragraphes ; Ctrl+Z annule. Refusé en lecture seule. `detail.ok` est mis à true si l'insertion a eu lieu.
  useEffect(() => {
    if (!editor) return;
    const insérer = (e) => {
      const texte = String(e.detail?.texte || "").trim();
      if (!texte || lectureSeule || !editor.isEditable) return;
      const échapper = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const html = texte.split(/\n{2,}/).map((bloc) => "<p>" + échapper(bloc).replace(/\n/g, "<br>") + "</p>").join("");
      editor.chain().focus().insertContentAt(editor.state.selection.to, html).run();
      if (e.detail) e.detail.ok = true;
    };
    window.addEventListener("cursus-inserer-texte", insérer);
    return () => window.removeEventListener("cursus-inserer-texte", insérer);
  }, [editor, lectureSeule]);

  // Demande venue d'ailleurs de chercher un extrait dans CE chapitre (« voir dans le texte » d'un relevé « Interroger le livre »).
  useEffect(() => {
    const chercher = (e) => {
      const requete = String(e.detail?.requete || "").trim();
      const voulu = e.detail?.nœudId;
      if (!requete || !editor) return;
      if (voulu && nœudIdVueRef.current !== voulu) return; // le chapitre voulu n'est pas encore affiché : un envoi suivant s'en charge
      // L'extrait peut ne pas se retrouver tel quel (texte dicté : « qu' il » avec espace après l'apostrophe, « ... » ou « … », guillemets droits ou courbes,
      // texte modifié depuis le relevé). Pour son premier morceau (avant « […] », sans « » de bord) puis ses 8 et 5 premiers mots, dans cet ordre :
      // tel quel, puis en ignorant ponctuation et espaces (comme dans Word). Le plus LONG candidat qui se retrouve l'emporte.
      let choisie = requete, souple = false;
      try {
        const premier = requete.split(/\[\s*(?:…|\.\.\.)\s*\]/)[0].replace(/^[\s«»"“”]+|[\s«»"“”]+$/g, "");
        const mots = premier.split(/\s+/).filter(Boolean);
        const candidats = [requete, premier, mots.slice(0, 8).join(" "), mots.slice(0, 5).join(" "), mots.slice(0, 3).join(" ")].filter((c, k, a) => c && a.indexOf(c) === k);
        for (const c of candidats) {
          if (occurrencesDansDoc(editor.state.doc, c, {}).length) { choisie = c; souple = false; break; }
          if (occurrencesDansDoc(editor.state.doc, c, { ignorerPonct: true, ignorerEsp: true }).length) { choisie = c; souple = true; break; }
        }
      } catch { /* on garde l'extrait entier */ }
      setRechercheSouple(souple);
      setRequeteRecherche(choisie); setPorteeRecherche("chapitre"); setDemandeRecherche((d) => d + 1); setRechercheOuverte(true);
    };
    window.addEventListener("cursus-chercher", chercher);
    return () => window.removeEventListener("cursus-chercher", chercher);
  }, [editor]);

  useEffect(() => {
    const timer = setTimeout(recalculerNumérosDeLigne, 60);
    return () => clearTimeout(timer);
  }, [modeFocus, formatRéférence, vuePage, stylesProjet, recalculerNumérosDeLigne]);

  // Instantané juste avant une modification en masse (nettoyage mécanique) : permet de revenir en arrière même après rechargement.
  const sauvegarderAvant = useCallback(async (libelle = "Avant nettoyage mécanique") => {
    if (!editor || !nœud?.id) return;
    const html = editor.getHTML();
    const apercu = libelle + " — " + html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) + "…";
    const { data } = await supabase.from("versions_noeuds")
      .insert({ noeud_id: nœud.id, contenu: html, mots: compterMots(html), apercu }).select().single();
    if (data) setHistorique((prev) => [{ id: data.id, contenu: data.contenu, mots: data.mots, aperçu: data.apercu, horodatage: formaterDateHeure(data.created_at) }, ...prev]);
  }, [editor, nœud?.id]);

  // Instantané d'historique d'un texte donné (utilisé pour ne JAMAIS perdre l'une des deux versions lors d'un conflit).
  const instantané = async (libelle, html) => {
    if (!nœud?.id) return;
    const apercu = libelle + " — " + html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) + "…";
    const { data } = await supabase.from("versions_noeuds").insert({ noeud_id: nœud.id, contenu: html, mots: compterMots(html), apercu }).select().single();
    if (data) setHistorique((prev) => [{ id: data.id, contenu: data.contenu, mots: data.mots, aperçu: data.apercu, horodatage: formaterDateHeure(data.created_at) }, ...prev]);
  };
  // Conflit : « garder ma version » (celle du compte est gardée dans l'historique) ou « prendre celle du compte » (la mienne y est gardée).
  const garderMaVersion = async () => {
    const c = conflit; if (!c) return;
    try { await instantané("Version d'un autre appareil, avant écrasement", c.theirs); } catch { /* sans historique */ }
    versionConnue.current = c.mis_a_jour; dernierEnregistréHtml.current = c.theirs; enConflit.current = false; setConflit(null);
    enregistrerRef.current(nœud.id, contenuRef.current);
  };
  const prendreVersionCompte = async () => {
    const c = conflit; if (!c || !editor) return;
    try { await instantané("Ma version, avant de reprendre celle du compte", contenuRef.current); } catch { /* sans historique */ }
    editor.commands.setContent(c.theirs, false);
    contenuRef.current = c.theirs; dernierEnregistréHtml.current = c.theirs; versionConnue.current = c.mis_a_jour;
    onTexteChange?.(nœud.id, c.theirs); oublierBrouillon(nœud.id);
    enConflit.current = false; setConflit(null); setStatutSauvegarde("sauvegardé");
  };

  const restaurerVersion = useCallback(async (contenu) => {
    // Filet de sécurité : le texte actuel est gardé dans l'historique avant d'être remplacé.
    if (editor && nœud?.id) {
      const html = editor.getHTML();
      const apercu = "Avant restauration — " + html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) + "…";
      const { data } = await supabase.from("versions_noeuds")
        .insert({ noeud_id: nœud.id, contenu: html, mots: compterMots(html), apercu }).select().single();
      if (data) setHistorique((prev) => [{ id: data.id, contenu: data.contenu, mots: data.mots, aperçu: data.apercu, horodatage: formaterDateHeure(data.created_at) }, ...prev]);
    }
    editor?.commands.setContent(contenu, true); // true : déclenche l'enregistrement du texte restauré
    setVoirHistorique(false);
  }, [editor, nœud?.id]);

  // Lecture à voix haute (01/10/2026) — lit la sélection en cours dans
  // l'éditeur si elle n'est pas vide, sinon tout le texte du chapitre.
  const obtenirTexteLecture = useCallback(() => {
    const ed = editeurBarreRef.current || editor;
    if (!ed) return "";
    const { from, to, empty } = ed.state.selection;
    if (!empty) return ed.state.doc.textBetween(from, to, "\n");
    return ed !== editor ? texteFinal(ed.state.doc) : ed.getText();
  }, [editor]);

  const basculerLecture = useCallback(() => {
    if (étatLecture === "arrêté") {
      const texte = obtenirTexteLecture();
      if (!texte.trim()) return;
      setErreurLecture(null);
      setProgressionLecture(null);
      // CORRECTIF 01/10/2026 — signalé en usage réel : "presqu'une minute"
      // avant que la lecture démarre, "parfois elle ne se lance pas". Deux
      // causes distinctes : (a) la première tranche était trop longue à
      // générer côté OpenAI (voir lectureVoix.js, tranches raccourcies +
      // préchargement) ; (b) RIEN n'indiquait ici qu'un clic avait été pris
      // en compte pendant cette attente — un clic répété par impatience
      // relançait lire() depuis zéro (elle annule la tentative précédente),
      // ce qui pouvait donner l'impression que "ça ne démarre jamais".
      // État "chargement" distinct, affiché immédiatement, AVANT le moindre
      // appel réseau — le bouton est désactivé pendant cet état (voir plus
      // bas), un second clic ne peut donc plus relancer par-dessus.
      setÉtatLecture("chargement");
      lire(texte, {
        voix: voixLecture,
        vitesse: vitesseLecture,
        onDébut: () => setÉtatLecture("lecture"),
        onTranche: (i, total) => setProgressionLecture(total > 1 ? `${i}/${total}` : null),
        onFin: () => { setÉtatLecture("arrêté"); setProgressionLecture(null); rafraîchirSolde(); },
        onErreur: (message) => { setErreurLecture(message); setÉtatLecture("arrêté"); setProgressionLecture(null); rafraîchirSolde(); },
      });
    } else if (étatLecture === "lecture") {
      basculerPause();
      setÉtatLecture("pause");
    } else if (étatLecture === "pause") {
      basculerPause();
      setÉtatLecture("lecture");
    }
  }, [étatLecture, obtenirTexteLecture, voixLecture, vitesseLecture, rafraîchirSolde]);

  // Changer de chapitre/scène (nœud) ou quitter l'éditeur en plein
  // lecture ne doit pas laisser la voix continuer sur un texte qui n'est
  // plus affiché.
  useEffect(() => {
    return () => { arrêterLecture(); setÉtatLecture("arrêté"); setErreurLecture(null); setProgressionLecture(null); };
  }, [nœud?.id]);

  if (!nœud) return (
    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "#bbb", fontSize: 14 }}>
      Sélectionnez un chapitre ou une scène dans la structure pour commencer à écrire.
    </div>
  );

  // Actions du ruban (voir src/lib/rubanCatalogue.js : une fonction « fait » doit avoir son entrée ici).
  const actionsRuban = {
    question: { onClick: () => ouvrirQuestion() },
    rechercher: { onClick: () => ouvrirRecherche("chapitre") },
    atteindre: { onClick: () => ouvrirRecherche("atteindre") },
    entetes: { onClick: () => setEntetesOuvert(true) },
    statistiques: { onClick: () => { viseVolet(); setStatsOuvert(true); } },
    saut_page: { onClick: () => editor?.commands.insererSautDePage(), desactive: lectureSeule },
    copier: { onClick: () => { const ed = editeurBarreRef.current || editor; navigator.clipboard?.writeText(ed === editor ? (editor?.getText() || "") : texteFinal(ed.state.doc)); setTexteCopié(true); setTimeout(() => setTexteCopié(false), 2000); }, libelle: texteCopié ? "Copié !" : undefined, actif: texteCopié },
    photo: { onClick: () => setPhotoOuverte(true), desactive: lectureSeule },
    image: { onClick: () => window.dispatchEvent(new CustomEvent("cursus-inserer-image")), desactive: lectureSeule },
    styles: { onClick: () => setGalerieOuverte(true) },
    regle: { onClick: () => { if (!vuePage) basculerVuePage(); }, actif: vuePage },
    vuepage: { onClick: basculerVuePage, actif: vuePage },
    focus: { onClick: () => setModeFocus(true) },
    note: { onClick: () => editor?.chain().focus().insertContent({ type: "note", attrs: { texte: "" } }).run(), desactive: lectureSeule },
    table_matieres: { onClick: () => "La table des matières se génère automatiquement à l'export Word (Parties, Chapitres, Scènes)." },
    correction: { onClick: () => setCorrectionOuverte(true), desactive: lectureSeule },
    fond: { onClick: () => { viseVolet(); setAvisOuvert(true); }, desactive: lectureSeule },
    faits: { onClick: () => { viseVolet(); setVérificationOuverte(true); }, desactive: lectureSeule },
    profil: { onClick: () => { viseVolet(); setProfilOuvert(true); }, desactive: lectureSeule },
    nettoyage: { onClick: () => setNettoyageOuvert(true), desactive: lectureSeule },
    historique: { onClick: () => setVoirHistorique(!voirHistorique), actif: voirHistorique, libelle: `Historique (${historique.length})` },
    lire: { onClick: basculerLecture },
    volet_reference: { onClick: () => window.dispatchEvent(new CustomEvent("cursus-volet-reference")) },
    aide: { onClick: () => window.dispatchEvent(new CustomEvent("cursus-aide")) },
    mode_emploi: { onClick: () => window.dispatchEvent(new CustomEvent("cursus-mode-emploi")) },
  };

  // Contrôles partagés entre le menu « ⋯ » du mobile et le ruban du bureau.
  const lectureJSX = (<>
  {voixDisponible() && (
    <button
      onClick={basculerLecture}
      disabled={étatLecture === "chargement"}
      style={{
        fontSize: 12, color: étatLecture !== "arrêté" ? "#7F77DD" : "#999",
        background: étatLecture !== "arrêté" ? "#F5F4FD" : "none",
        border: "none", cursor: étatLecture === "chargement" ? "default" : "pointer", borderRadius: 6,
        padding: "4px 8px", fontFamily: "inherit",
        opacity: étatLecture === "chargement" ? 0.7 : 1,
      }}
      title="Lit la sélection en cours, ou tout le texte si rien n'est sélectionné"
    >
      {étatLecture === "chargement" ? "⏳ Préparation…" : étatLecture === "lecture" ? "⏸ Lecture…" : étatLecture === "pause" ? "▶ Reprendre" : "🔊 Lire à voix haute"}
      {progressionLecture ? ` (${progressionLecture})` : ""}
    </button>
  )}
  {voixDisponible() && (
    <>
      <select
        value={voixLecture}
        onChange={(e) => setVoixLecture(e.target.value)}
        title="Voix de lecture — le changement s'applique à la prochaine lecture lancée"
        style={{ fontSize: 11, color: "#777", border: "0.5px solid #ddd", borderRadius: 6, padding: "3px 4px", fontFamily: "inherit", background: "#fff", cursor: "pointer" }}
      >
        {VOIX_DISPONIBLES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
      </select>
      <select
        value={vitesseLecture}
        onChange={(e) => setVitesseLecture(Number(e.target.value))}
        title="Vitesse de lecture — le changement s'applique à la prochaine lecture lancée"
        style={{ fontSize: 11, color: "#777", border: "0.5px solid #ddd", borderRadius: 6, padding: "3px 4px", fontFamily: "inherit", background: "#fff", cursor: "pointer" }}
      >
        {VITESSES_DISPONIBLES.map((v) => <option key={v} value={v}>{v}×</option>)}
      </select>
    </>
  )}
  {voixDisponible() && solde && (
    <span
      title={`Lecture à voix haute ce mois-ci : ${solde.utilise.toLocaleString("fr-FR")} caractères lus sur ${solde.disponible.toLocaleString("fr-FR")} disponibles (${solde.quota_inclus.toLocaleString("fr-FR")} inclus dans votre formule${solde.credits ? `, plus ${solde.credits.toLocaleString("fr-FR")} de crédit` : ""}). Se renouvelle le 1er du mois.`}
      style={{ fontSize: 11, color: solde.restant < solde.disponible * 0.1 ? "#A32D2D" : "#999", whiteSpace: "nowrap" }}
    >
      {Math.round(solde.restant / 1000).toLocaleString("fr-FR")} k car. restants
    </span>
  )}
  {étatLecture !== "arrêté" && (
    <button
      onClick={() => { arrêterLecture(); setÉtatLecture("arrêté"); setProgressionLecture(null); }}
      style={{
        fontSize: 12, color: "#999", background: "none",
        border: "none", cursor: "pointer", borderRadius: 6,
        padding: "4px 6px", fontFamily: "inherit",
      }}
      title="Arrêter la lecture"
    >
      ⏹
    </button>
  )}
  </>);
  const formatSelectJSX = (
  <select
    value={formatRéférence}
    onChange={(e) => setFormatRéférence(e.target.value)}
    title="Format de référence pour la largeur de colonne et les numéros de ligne — les numéros restent stables tant que ce choix ne change pas"
    style={{ fontSize: 11, color: "#777", border: "0.5px solid #ddd", borderRadius: 6, padding: "3px 6px", fontFamily: "inherit", background: "#fff", cursor: "pointer" }}
  >
    {Object.entries(FORMATS_RÉFÉRENCE).map(([clé, f]) => (
      <option key={clé} value={clé}>{f.label}</option>
    ))}
  </select>
  );

  return (
    <div style={{
      display: "flex", flexDirection: "column", height: "100%", minHeight: 0,
      background: modeFocus ? "#f7f6f1" : "#fff",
      transition: "background 0.4s",
    }}
      className={modeFocus ? "mode-focus" : ""}
    >
      {/* ── En-tête ── */}
      {!modeFocus && (
        <div style={{
          padding: mobile ? "6px 10px" : "10px 20px", borderBottom: "0.5px solid #e5e5e5",
          display: "flex", alignItems: "center", gap: mobile ? 8 : 10, flexWrap: "wrap",
          background: "#fafafa",
          flexShrink: 0,
        }}>
          <button onClick={onRetour}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, color: "#999", fontFamily: "inherit" }}
            title="Retour à la structure">←</button>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: projetCouleur }} />
          {!mobile && <span style={{ fontSize: 13, color: "#999" }}>{projetTitre}</span>}
          {!mobile && <span style={{ fontSize: 13, color: "#ccc" }}>›</span>}
          <span style={mobile
            ? { fontSize: 14, fontWeight: 500, color: "#333", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
            : { fontSize: 13, fontWeight: 500, color: "#333" }}>{nœud.titre}</span>
          {!mobile && <div style={{ flex: 1 }} />}
          <IndicateurSauvegarde état={statutSauvegarde} court={mobile} />
          {mobile && étatLecture !== "arrêté" && !actionsOuvertes && (
            <button onClick={() => { arrêterLecture(); setÉtatLecture("arrêté"); setProgressionLecture(null); }}
              style={{ fontSize: 14, color: "#7F77DD", background: "#F5F4FD", border: "none", borderRadius: 6, padding: "4px 8px", fontFamily: "inherit", cursor: "pointer" }}
              title="Arrêter la lecture">⏹</button>
          )}
          {mobile && (
            <button onClick={() => setActionsOuvertes((o) => !o)} aria-expanded={actionsOuvertes} aria-label="Actions du chapitre"
              style={{ fontSize: 18, lineHeight: 1, color: actionsOuvertes ? projetCouleur : "#777", background: actionsOuvertes ? `${projetCouleur}15` : "none", border: "none", borderRadius: 6, padding: "4px 9px", fontFamily: "inherit", cursor: "pointer" }}>⋯</button>
          )}
          {mobile && actionsOuvertes && <div style={{ flexBasis: "100%", height: 0 }} />}
          {mobile && actionsOuvertes && (<>
          {formatSelectJSX}
          {!mobile && (
            <button onClick={basculerVuePage} aria-pressed={vuePage}
              title="Vue page : afficher la feuille avec ses limites et ses marges (celles de l'export Word)"
              style={{ fontSize: 11, color: vuePage ? projetCouleur : "#777", background: vuePage ? `${projetCouleur}15` : "#fff", border: "0.5px solid #ddd", borderRadius: 6, padding: "3px 8px", fontFamily: "inherit", cursor: "pointer" }}>
              📄 Vue page
            </button>
          )}
          <button
            onClick={() => {
              const texte = editor?.getText() || "";
              navigator.clipboard?.writeText(texte);
              setTexteCopié(true);
              setTimeout(() => setTexteCopié(false), 2000);
            }}
            style={{
              fontSize: 12, color: texteCopié ? "#1D9E75" : "#999",
              background: texteCopié ? "#E1F5EE" : "none",
              border: "none", cursor: "pointer", borderRadius: 6,
              padding: "4px 8px", fontFamily: "inherit",
            }}
            title="Copier tout le texte du chapitre"
          >
            {texteCopié ? "✓ Copié !" : "📋 Copier tout"}
          </button>
          {!lectureSeule && (
            <button
              onClick={() => setPhotoOuverte(true)}
              style={{
                fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
                border: "none", cursor: "pointer", borderRadius: 6,
                padding: "4px 8px", fontFamily: "inherit",
              }}
              title="Photographier une page : l'IA la recopie fidèlement (fautes comprises) en texte dans le chapitre"
            >
              📷 Lire une photo
            </button>
          )}
          <button
            onClick={() => setGalerieOuverte(true)}
            style={{
              fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
              border: "none", cursor: "pointer", borderRadius: 6,
              padding: "4px 8px", fontFamily: "inherit",
            }}
            title="Styles du projet : régler une fois la police, la taille, l'interligne… de Normal, Titres, Citation (comme les Styles de Word)"
          >
            🎨 Styles
          </button>
          {!lectureSeule && (
            <button
              onClick={() => setProfilOuvert(true)}
              style={{
                fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
                border: "none", cursor: "pointer", borderRadius: 6,
                padding: "4px 8px", fontFamily: "inherit",
              }}
              title="Mesure l'effort que le texte impose au lecteur (référents, liens logiques, structure…), avec citations vérifiées ; ne modifie rien"
            >
              📊 Profil de lisibilité
            </button>
          )}
          {!lectureSeule && (
            <button
              onClick={() => setNettoyageOuvert(true)}
              style={{
                fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
                border: "none", cursor: "pointer", borderRadius: 6,
                padding: "4px 8px", fontFamily: "inherit",
              }}
              title="Étape 0, sans IA : typographie (règles à cocher, aperçu), répétitions, tics et rythme du texte"
            >
              🧹 Nettoyage mécanique
            </button>
          )}
          {!lectureSeule && (
            <button
              onClick={() => setCorrectionOuverte(true)}
              style={{
                fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
                border: "none", cursor: "pointer", borderRadius: 6,
                padding: "4px 8px", fontFamily: "inherit",
              }}
              title="Une seule passe de correction sur tout le texte (ou la sélection) : vous voyez les changements puis vous les appliquez d'un clic"
            >
              ✨ Correction rapide
            </button>
          )}
          {!lectureSeule && (
            <button
              onClick={() => setAvisOuvert(true)}
              style={{
                fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
                border: "none", cursor: "pointer", borderRadius: 6,
                padding: "4px 8px", fontFamily: "inherit",
              }}
              title="Avis d'éditeur sur le fond : est-ce que ça tient la route, ce qui fonctionne, ce qu'il y a lieu de changer (cohérence, vraisemblance, rythme, logique)"
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><IconeLoupe type="fond" taille={16} />Vérifier le fond</span>
            </button>
          )}
          {!lectureSeule && (
            <button
              onClick={() => setVérificationOuverte(true)}
              style={{
                fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`,
                border: "none", cursor: "pointer", borderRadius: 6,
                padding: "4px 8px", fontFamily: "inherit",
              }}
              title="Vérifie les faits et les chiffres du texte (calculs refaits, recherche web, sources) et propose des reformulations"
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><IconeLoupe type="faits" taille={16} />Vérifier les faits</span>
            </button>
          )}
          <button onClick={ouvrirQuestion} style={{ fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`, border: "none", cursor: "pointer", borderRadius: 6, padding: "4px 8px", fontFamily: "inherit" }} title="Poser une question à l'IA sans passer par le Co-pilote">💬 Question rapide</button>
          <button onClick={() => ouvrirRecherche("chapitre")} style={{ fontSize: 12, color: projetCouleur, background: `${projetCouleur}15`, border: "none", cursor: "pointer", borderRadius: 6, padding: "4px 8px", fontFamily: "inherit" }} title="Rechercher et remplacer dans le chapitre ou dans tout le livre">🔎 Rechercher / remplacer</button>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap", whiteSpace: "nowrap", flexBasis: "100%", minWidth: 0, overflowX: "auto" }}>{lectureJSX}</div>
          <button
            onClick={() => setVoirHistorique(!voirHistorique)}
            style={{
              fontSize: 12, color: voirHistorique ? projetCouleur : "#999",
              background: voirHistorique ? `${projetCouleur}15` : "none",
              border: "none", cursor: "pointer", borderRadius: 6,
              padding: "4px 8px", fontFamily: "inherit",
            }}
            title="Historique de versions"
          >
            ↺ Historique ({historique.length})
          </button>
          </>)}
        </div>
      )}

      {galerieOuverte && (
        <GalerieStyles projetId={projetIdStyles} styles={stylesProjet} couleur={projetCouleur} lectureSeule={lectureSeule}
          onEnregistre={setStylesProjet} onFermer={() => setGalerieOuverte(false)} />
      )}
      {entetesOuvert && (
        <EntetesPages projetId={projetIdStyles} titre={projetTitre} styles={stylesProjet} couleur={projetCouleur} lectureSeule={lectureSeule}
          onEnregistre={setStylesProjet} onFermer={() => setEntetesOuvert(false)} />
      )}

      {conflit && editor && (
        <div role="alertdialog" style={{ position: "fixed", zIndex: 1250, top: 64, left: "50%", transform: "translateX(-50%)", width: "min(580px, calc(100vw - 24px))", background: conflit.auto ? "#E8F5EF" : "#FDECEC", border: `1px solid ${conflit.auto ? "#9AD3BC" : "#E8A0A0"}`, borderRadius: 10, boxShadow: "0 6px 24px rgba(0,0,0,.22)", padding: "12px 14px", fontSize: 13, color: "#3a2a2a", lineHeight: 1.5 }}>
          {conflit.auto ? (
            <>
              <b>Ce chapitre a été mis à jour depuis un autre appareil ou onglet.</b> La version la plus récente du compte vient d'être chargée ({compterMots(conflit.theirs)} mots). La version précédente est dans l'historique (↺).
              <div style={{ marginTop: 8 }}><button type="button" onClick={() => setConflit(null)} style={{ fontSize: 13, padding: "6px 12px", borderRadius: 8, border: "0.5px solid #ccc", background: "#fff", color: "#333", cursor: "pointer", fontFamily: "inherit" }}>Compris</button></div>
            </>
          ) : (
            <>
              <b>Ce chapitre a été modifié ailleurs (autre appareil ou onglet) pendant que vous écriviez ici.</b> Rien n'a été écrasé. Version du compte : {compterMots(conflit.theirs)} mots ; votre version ici : {compterMots(conflit.mine)} mots. Quelle version garder ? <span style={{ color: "#777" }}>L'autre reste dans l'historique (↺), rien n'est perdu.</span>
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={garderMaVersion} style={{ fontSize: 13, padding: "6px 12px", borderRadius: 8, border: "none", background: "#7F77DD", color: "#fff", cursor: "pointer", fontFamily: "inherit" }}>Garder MA version (écrase celle du compte)</button>
                <button type="button" onClick={prendreVersionCompte} style={{ fontSize: 13, padding: "6px 12px", borderRadius: 8, border: "0.5px solid #ccc", background: "#fff", color: "#333", cursor: "pointer", fontFamily: "inherit" }}>Prendre la version du compte</button>
              </div>
            </>
          )}
        </div>
      )}

      {brouillonTrouvé && editor && (
        <div role="alert" style={{ position: "fixed", zIndex: 1200, top: 64, left: "50%", transform: "translateX(-50%)", width: "min(560px, calc(100vw - 24px))", background: "#FFF6E0", border: "1px solid #E8C770", borderRadius: 10, boxShadow: "0 6px 24px rgba(0,0,0,.2)", padding: "12px 14px", fontSize: 13, color: "#5a4200", lineHeight: 1.5 }}>
          <b>Travail non enregistré retrouvé sur cet appareil.</b> Une version plus récente de ce chapitre ({compterMots(brouillonTrouvé.html)} mots, {new Date(brouillonTrouvé.le).toLocaleString("fr-BE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}) diffère de celle du compte ({compterMots(nœud?.texte || "")} mots).
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={async () => { try { await sauvegarderAvant("Avant récupération du brouillon local"); } catch { /* sans historique */ } editor.commands.setContent(brouillonTrouvé.html, true); setBrouillonTrouvé(null); }} style={{ fontSize: 13, padding: "6px 12px", borderRadius: 8, border: "none", background: "#7F77DD", color: "#fff", cursor: "pointer", fontFamily: "inherit" }}>Récupérer ce travail</button>
            <button type="button" onClick={() => { oublierBrouillon(nœud.id); setBrouillonTrouvé(null); }} style={{ fontSize: 13, padding: "6px 12px", borderRadius: 8, border: "0.5px solid #ccc", background: "#fff", color: "#555", cursor: "pointer", fontFamily: "inherit" }}>Ignorer (garder la version du compte)</button>
          </div>
        </div>
      )}

      {statsOuvert && editor && (
        <StatistiquesTexte editor={edOutil} noeuds={aplatirStructure(structureProjet)} noeudId={idOutil} couleur={projetCouleur} mobile={mobile} onFermer={() => setStatsOuvert(false)} />
      )}

      {profilOuvert && editor && (
        <ProfilLisibilite editor={edOutil} noeudId={idOutil} onUsage={(action, nb) => noterUsageIA({ projetId: nœud?.projet_id, noeudId: nœud?.id, outil: "profil_lisibilite", action, nb })} couleur={projetCouleur} typeProjet={typeProjet} onFermer={() => setProfilOuvert(false)} />
      )}

      {photoOuverte && editor && (
        <LirePhoto editor={editor} noeudId={nœud?.id} onUsage={(action, nb) => noterUsageIA({ projetId: nœud?.projet_id, noeudId: nœud?.id, outil: "lecture_photo", action, nb })} couleur={projetCouleur} onFermer={() => setPhotoOuverte(false)} />
      )}

      {nettoyageOuvert && editor && (
        <NettoyageMecanique editor={editor} couleur={projetCouleur} onFermer={() => setNettoyageOuvert(false)} onAvantModification={sauvegarderAvant} />
      )}

      {avisOuvert && editor && (
        <AvisSurLeFond editor={edOutil} noeudId={idOutil} onUsage={(action, nb) => noterUsageIA({ projetId: nœud?.projet_id, noeudId: nœud?.id, outil: "avis_fond", action, nb })} couleur={projetCouleur} onFermer={() => setAvisOuvert(false)} />
      )}

      {vérificationOuverte && editor && (
        <VerifierLeFond editor={edOutil} noeudId={idOutil} onUsage={(action, nb) => noterUsageIA({ projetId: nœud?.projet_id, noeudId: nœud?.id, outil: "verifier_le_fond", action, nb })} couleur={projetCouleur} onFermer={() => setVérificationOuverte(false)} />
      )}

      {rechercheOuverte && (
        <RechercheRemplacement editor={editor} couleur={projetCouleur} lectureSeule={lectureSeule} mobile={mobile} requeteInitiale={requeteRecherche} porteeInitiale={porteeRecherche} demande={demandeRecherche} souple={rechercheSouple} onAtteindreLigne={atteindreLigne} ligneDePos={ligneDePos} nbLignes={numérosDeLigne.length} noeudId={nœud?.id}
          noeuds={aplatirStructure(structureProjet)} onOuvrirNoeud={onOuvrirNoeud} onEcrireNoeud={onEcrireAutreNoeud} onRenommerNoeud={onRenommerNoeud} sauvegarderAvant={sauvegarderAvant} onFermer={() => setRechercheOuverte(false)} />
      )}

      {questionOuverte && (
        <QuestionRapide editor={editor} noeudId={nœud?.id} couleur={projetCouleur} lectureSeule={lectureSeule} mobile={mobile} selectionInitiale={selectionQuestion} onFermer={() => setQuestionOuverte(false)} />
      )}

      {correctionOuverte && editor && (
        <CorrectionRapide editor={editor} noeudId={nœud?.id} onUsage={(action, nb) => noterUsageIA({ projetId: nœud?.projet_id, noeudId: nœud?.id, outil: "correction_rapide", action, nb })} couleur={projetCouleur} onFermer={() => setCorrectionOuverte(false)} />
      )}

      {!modeFocus && erreurLecture && (
        <div style={{
          padding: "6px 20px", background: "#FBE9E9", color: "#A32D2D",
          fontSize: 11.5, display: "flex", alignItems: "center", gap: 8,
        }}>
          <span style={{ flex: 1 }}>🔊 {erreurLecture}</span>
          <button onClick={() => setErreurLecture(null)} style={{ background: "none", border: "none", color: "#A32D2D", cursor: "pointer", fontSize: 13, fontFamily: "inherit", padding: 0 }}>✕</button>
        </div>
      )}

      {/* ── Barre d'outils ── */}
      {mobile || modeFocus ? (
        <BarreOutils editor={editeurBarre} modeFocus={modeFocus} mobile={mobile} onToggleFocus={() => setModeFocus(!modeFocus)} />
      ) : (
        <RubanEditeur couleur={projetCouleur} actions={actionsRuban} controles={{ format: formatSelectJSX, lecture: <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap", whiteSpace: "nowrap" }}>{lectureJSX}</div> }}
          accueil={<BarreOutils editor={editeurBarre} modeFocus={modeFocus} mobile={mobile} onToggleFocus={() => setModeFocus(!modeFocus)} />} lectureSeule={lectureSeule} />
      )}

      {/* ── Zone centrale : éditeur + historique ── */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", overflow: "hidden" }}>

        {/* Volet « Texte de référence » : À GAUCHE du texte, sous le même ruban (04/12/2026) */}
        {voletReference && !modeFocus && (
          <div style={{ flex: "0 0 42%", minWidth: 0, minHeight: 0, display: "flex", borderRight: "0.5px solid #e5e5e5" }}>{voletReference}</div>
        )}

        {/* Zone d'écriture */}
        <div style={{
          flex: 1, minHeight: 0, minWidth: 0, overflowY: "auto",
          padding: modeFocus ? "60px 0" : mobile ? "10px 0 24px" : "32px 0",
          display: "flex", justifyContent: "center",
          ...(pageVisible ? { background: "#EEEDF0", padding: "36px 0 24px" } : {}),
        }}>
          <div style={pageVisible ? {
            // Feuille : largeur de texte = largeur de l'export + marges de chaque côté ; limites en pointillés.
            position: "relative", boxSizing: "border-box", width: "100%", alignSelf: "flex-start",
            maxWidth: largeurPage,
            padding: `${FORMATS_RÉFÉRENCE[formatRéférence].margePx}px ${droitePx}px ${FORMATS_RÉFÉRENCE[formatRéférence].margePx}px ${gauchePx}px`,
            background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.18)", border: "0.5px solid #d8d8d8",
            minHeight: FORMATS_RÉFÉRENCE[formatRéférence].hauteurPx + 2 * FORMATS_RÉFÉRENCE[formatRéférence].margePx,
          } : {
            width: "100%",
            maxWidth: FORMATS_RÉFÉRENCE[formatRéférence].largeurPx,
            padding: mobile ? "0 12px 0 40px" : "0 40px",
          }}>
            {pageVisible && (<>
              {/* Règle collée en haut de la zone défilante (28/10 → 02/11/2026 : elle défilait avec la page et disparaissait). */}
              <div style={{ position: "sticky", top: 26, height: 0, zIndex: 6, display: "flow-root", margin: `-${FORMATS_RÉFÉRENCE[formatRéférence].margePx}px -${droitePx}px ${FORMATS_RÉFÉRENCE[formatRéférence].margePx}px -${gauchePx}px` }}>
              <RegleCm largeurPage={largeurPage} gauchePx={gauchePx} droitePx={droitePx} retrait={{ gauche: retraitCurseur.gauche, premiere: retraitCurseur.premiere ?? (stylesProjet?.normal?.alinea || 0), droite: retraitCurseur.droite, tabs: retraitCurseur.tabs }}
                editable={!lectureSeule && !!projetIdStyles} onChange={changerRègle} />
              </div>
              {erreurRègle && <div style={{ position: "absolute", top: -36, right: 0, fontSize: 10.5, color: "#A32D2D" }}>⚠ {erreurRègle}</div>}
              <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: gauchePx, borderLeft: "1px dashed #cfcfe0", pointerEvents: "none" }} />
              <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, right: droitePx, borderRight: "1px dashed #cfcfe0", pointerEvents: "none" }} />
              <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: FORMATS_RÉFÉRENCE[formatRéférence].margePx, borderTop: "1px dashed #cfcfe0", pointerEvents: "none" }} />
              <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: FORMATS_RÉFÉRENCE[formatRéférence].margePx + FORMATS_RÉFÉRENCE[formatRéférence].hauteurPx, borderTop: "1px dashed #cfcfe0", pointerEvents: "none" }} />
            </>)}
            {/* Titre du chapitre en mode focus */}
            {modeFocus && (
              <div style={{
                fontSize: 11, fontWeight: 500, color: `${projetCouleur}99`,
                letterSpacing: "0.07em", textTransform: "uppercase",
                marginBottom: 12,
              }}>
                {projetTitre} · {nœud.titre}
              </div>
            )}

            {/* Numéros de ligne + éditeur — la gouttière est un élément
                totalement séparé du contenu éditable de ProseMirror : elle
                ne peut donc jamais se retrouver dans editor.getText() ni
                dans une sélection/copie faite dans le texte. */}
            <div ref={wrapperLigneRef} style={{ position: "relative" }}>
              <div style={{
                position: "absolute", left: -34, top: 0, width: 28,
                textAlign: "right", userSelect: "none", pointerEvents: "none",
              }}>
                {numérosDeLigne.map((l) => (
                  <div key={l.numéro} style={{
                    position: "absolute", top: l.top, right: 0,
                    fontSize: 11, color: "#ccc", fontFamily: "Georgia, serif",
                  }}>
                    {l.numéro}
                  </div>
                ))}
              </div>
              {sautsDePage.map((s) => (
                <div key={s.top} style={{
                  position: "absolute", top: s.top, left: 0, right: 0,
                  borderTop: "1px dashed #ddd", userSelect: "none", pointerEvents: "none",
                }}>
                  <span style={{
                    position: "absolute", top: -8, left: "50%", transform: "translateX(-50%)",
                    background: "#fff", padding: "0 8px", fontSize: 10, color: "#bbb",
                    fontFamily: "-apple-system, sans-serif",
                  }}>
                    Page {s.pageSuivante}
                  </span>
                </div>
              ))}
              <EditorContent editor={editor} />
            </div>

            {listeNotes.length > 0 && (
              <div style={{
                marginTop: 24, paddingTop: 12, borderTop: "0.5px solid #e5e5e5",
              }}>
                <div style={{ fontSize: 10, fontWeight: 500, color: "#999", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
                  Notes
                </div>
                {listeNotes.map((n) => (
                  <div key={n.id} style={{ fontSize: 11.5, color: "#777", lineHeight: 1.6, marginBottom: 4, display: "flex", gap: 6 }}>
                    <span style={{ color: "#7F77DD", fontWeight: 600, flexShrink: 0 }}>[{n.id}]</span>
                    <span>{n.texte || <em style={{ color: "#bbb" }}>(note vide)</em>}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Panneau historique */}
        {voirHistorique && !modeFocus && (
          <PanneauHistorique
            historique={historique}
            chargement={chargementHistorique}
            onRestaurer={restaurerVersion}
            onFermer={() => setVoirHistorique(false)}
            couleur={projetCouleur}
            mobile={mobile}
          />
        )}
      </div>

      {/* ── Barre objectifs / stats ── */}
      <PanneauObjectifs
        caractèresSession={caractèresSession}
        motsChapitre={motsChapitre}
        objectifJournalier={objectifJournalier}
        objectifChapitre={objectifChapitre}
        durée={duréeSession}
        couleur={projetCouleur}
        onMàjObjectifs={(j, c) => { setObjectifJournalier(j); setObjectifChapitre(c); }}
        mobile={mobile}
      />
    </div>
  );
}

