/**
 * Suivi des modifications « à la Word » pour le volet de référence (04/12/2026).
 *
 * Principe : dans le volet, ce qu'on AJOUTE est marqué (rouge, souligné), ce qu'on SUPPRIME n'est jamais
 * effacé mais marqué (rouge, barré). Le tout est stocké dans le HTML du volet (`<span data-suivi="ajout|suppression">`).
 * Le vrai chapitre n'est JAMAIS touché par ce volet : pour retenir une modification, on la refait dans le chapitre.
 *
 * Mécanique (voir `appendTransaction`) : après chaque transaction qui change le texte, on compare l'ancien et le
 * nouveau document (plus petit intervalle modifié), on reconstruit le document « comme il aurait dû devenir » à
 * partir de l'ANCIEN (texte supprimé = marqué, texte ajouté = marqué), puis on remplace le document par celui-là.
 * Règles : supprimer du texte qu'on avait soi-même ajouté l'efface pour de vrai ; fusionner deux paragraphes
 * n'est pas suivi (annulé) ; les changements de mise en forme seuls (gras, etc.) ne sont pas suivis.
 *
 * Fonctions PURES (testables hors navigateur) : `calculerDocumentSuivi`, `tout accepter/rejeter` (sur un document).
 */
import { Mark, Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Fragment, Slice } from "@tiptap/pm/model";
import { ReplaceStep, ReplaceAroundStep, Transform } from "@tiptap/pm/transform";

export const COULEUR_SUIVI = "#c0392b";

export const Ajout = Mark.create({
  name: "ajout",
  inclusive: true,
  parseHTML() { return [{ tag: 'span[data-suivi="ajout"]' }]; },
  renderHTML({ HTMLAttributes }) {
    // PAS de style en ligne : quand le navigateur modifie le texte tout seul, ProseMirror relit le DOM et un
    // `text-decoration: underline` y serait lu comme la marque « souligné » (constaté le 04/12/2026). L'aspect
    // vient de la feuille de style du volet (`span[data-suivi]`).
    return ["span", { ...HTMLAttributes, "data-suivi": "ajout" }, 0];
  },
});

export const Suppression = Mark.create({
  name: "suppression",
  inclusive: false,
  parseHTML() { return [{ tag: 'span[data-suivi="suppression"]' }]; },
  renderHTML({ HTMLAttributes }) {
    return ["span", { ...HTMLAttributes, "data-suivi": "suppression" }, 0];
  },
});

export const cleSuivi = new PluginKey("suiviModifications");

/** Ajoute `marque` à tout le contenu en ligne d'un fragment (et retire la marque `suppression` du texte ajouté). */
function marquerFragment(frag, marque, schema) {
  const out = [];
  frag.forEach((n) => {
    if (n.isText) {
      let marks = n.marks.filter((m) => m.type.name !== "suppression");
      marks = marque.addToSet(marks);
      out.push(n.mark(marks));
    } else if (n.isInline) {
      out.push(n);
    } else {
      out.push(n.copy(marquerFragment(n.content, marque, schema)));
    }
  });
  return Fragment.fromArray(out);
}

/**
 * Cœur PUR. `ancien` / `nouveau` : documents ProseMirror (avant / après la frappe), `touche` : « Delete » si la
 * suppression venait de la touche Suppr (le curseur reste alors APRÈS le texte barré), sinon rien.
 * Renvoie `{ doc, curseur }` (document à adopter, position du curseur) ou `null` s'il n'y a rien à corriger.
 */
export function calculerDocumentSuivi(ancien, nouveau, touche = "") {
  const schema = ancien.type.schema;
  const mAjout = schema.marks.ajout;
  const mSupp = schema.marks.suppression;
  if (!mAjout || !mSupp) return null;

  let debut = ancien.content.findDiffStart(nouveau.content);
  if (debut == null) return null; // aucun changement
  let fin = ancien.content.findDiffEnd(nouveau.content);
  let { a: finA, b: finB } = fin;
  const recouvre = debut - Math.min(finA, finB);
  if (recouvre > 0) { finA += recouvre; finB += recouvre; debut -= recouvre; }

  // ── Texte supprimé : [debut, finA) dans l'ANCIEN document.
  const aMarquer = [];   // intervalles de texte à marquer « supprimé »
  const aEffacer = [];   // intervalles de texte qu'on avait ajouté nous-mêmes : vraiment effacés
  if (finA > debut) {
    ancien.nodesBetween(debut, finA, (n, pos) => {
      if (!n.isInline) return true;
      const a = Math.max(pos, debut);
      const b = Math.min(pos + n.nodeSize, finA);
      if (b <= a) return false;
      if (n.marks.some((m) => m.type === mSupp)) return false;       // déjà barré : on n'y touche pas
      if (n.marks.some((m) => m.type === mAjout)) aEffacer.push([a, b]);
      else aMarquer.push([a, b]);
      return false;
    });
  }

  // ── Texte ajouté : [debut, finB) dans le NOUVEAU document.
  const tranche = finB > debut ? nouveau.slice(debut, finB) : null;
  // Une tranche sans aucun texte (paragraphe vide, simple frontière de bloc) n'est jamais un « ajout » :
  // sinon supprimer / fusionner un paragraphe vide en AJOUTAIT une ligne vide impossible à effacer.
  const ajoutVide = !tranche || tranche.size === 0 || (tranche.content.textBetween(0, tranche.content.size, "", "\n").length === 0 && !tranche.content.firstChild?.isInline && !hasInline(tranche.content));

  // Rien de suivable (p. ex. fusion de paragraphes) : on revient au document d'avant.
  // Exception : supprimer un paragraphe VIDE (aucun texte perdu, mêmes paragraphes non vides) est accepté tel quel —
  // il n'y a rien à suivre, et sans cela une ligne vide (p. ex. héritée d'une ancienne copie) ne s'efface plus.
  if (aMarquer.length === 0 && aEffacer.length === 0 && ajoutVide && sansTexteSeulementVides(ancien, nouveau)) return { doc: nouveau, curseur: Math.min(debut, nouveau.content.size) };
  if (aMarquer.length === 0 && aEffacer.length === 0 && ajoutVide) return { doc: ancien, curseur: Math.min(debut, ancien.content.size) };

  return construire(ancien, debut, finA, tranche, aMarquer, aEffacer, mAjout, mSupp, touche);
}

function sansTexteSeulementVides(ancien, nouveau) {
  const liste = (d) => { const l = []; d.descendants((n) => { if (n.isTextblock) { l.push(n.textContent); return false; } return true; }); return l; };
  const a = liste(ancien), b = liste(nouveau);
  if (b.length >= a.length) return false;
  return JSON.stringify(a.filter((x) => x !== "")) === JSON.stringify(b.filter((x) => x !== ""));
}

function hasInline(fragment) {
  let trouve = false;
  fragment.descendants((n) => { if (n.isInline) trouve = true; return !trouve; });
  return trouve;
}

function construire(ancien, debut, finA, tranche, aMarquer, aEffacer, mAjout, mSupp, touche) {
  const t = new Transform(ancien);
  const schema = ancien.type.schema;
  // 1. marquer (ne change aucune position)
  for (const [a, b] of aMarquer) t.addMark(a, b, mSupp.create());
  // 2. effacer pour de vrai ce qu'on avait ajouté, de la fin vers le début
  const effacements = [...aEffacer].sort((x, y) => y[0] - x[0]);
  for (const [a, b] of effacements) t.delete(a, b);
  // 3. insérer le texte ajouté, APRÈS le texte supprimé (comme Word)
  const pointAjout = t.mapping.map(finA, 1);
  let curseur = pointAjout;
  if (tranche && tranche.size > 0) {
    const contenu = marquerFragment(tranche.content, mAjout.create(), schema);
    const sl = new Slice(contenu, tranche.openStart, tranche.openEnd);
    try {
      t.replace(pointAjout, pointAjout, sl);
      curseur = pointAjout + sl.size - sl.openStart - sl.openEnd;
    } catch (e) {
      return { doc: ancien, curseur: Math.min(debut, ancien.content.size) };
    }
  } else if (aMarquer.length || aEffacer.length) {
    // Suppression seule : Retour arrière → curseur AVANT le texte barré ; Suppr → APRÈS.
    curseur = touche === "Delete" ? pointAjout : t.mapping.map(debut, -1);
  }
  const taille = t.doc.content.size;
  return { doc: t.doc, curseur: Math.max(0, Math.min(curseur, taille)) };
}

/** Extension TipTap : active tant que `editor.storage.suivi.actif` est vrai. */
export const SuiviModifications = Extension.create({
  name: "suivi",
  addStorage() { return { actif: true, derniereTouche: "" }; },
  addProseMirrorPlugins() {
    const stockage = this.storage;
    return [
      new Plugin({
        key: cleSuivi,
        props: {
          handleKeyDown(_v, e) { stockage.derniereTouche = e.key; return false; },
        },
        appendTransaction(trs, ancienEtat, nouvelEtat) {
          if (!stockage.actif) return null;
          if (!trs.some((t) => t.docChanged)) return null;
          if (trs.some((t) => t.getMeta(cleSuivi) || t.getMeta("history$") || t.getMeta("addToHistory") === false)) return null;
          // Seuls les remplacements de contenu sont suivis (pas une simple mise en forme).
          const remplace = trs.some((t) => t.steps.some((s) => s instanceof ReplaceStep || s instanceof ReplaceAroundStep));
          if (!remplace) return null;
          const r = calculerDocumentSuivi(ancienEtat.doc, nouvelEtat.doc, stockage.derniereTouche);
          if (!r) return null;
          const tr = nouvelEtat.tr;
          tr.replaceWith(0, nouvelEtat.doc.content.size, r.doc.content);
          try { tr.setSelection(TextSelection.near(tr.doc.resolve(r.curseur))); } catch (e) { /* on garde la sélection */ }
          tr.setMeta(cleSuivi, true);
          return tr;
        },
      }),
    ];
  },
});

// ─── Accepter / rejeter ─────────────────────────────────────────────────────────

/** Liste les modifications d'un document : `[{ type: "ajout"|"suppression", de, a, texte }]` (suites contiguës fusionnées). */
export function listerModifications(doc) {
  const liste = [];
  doc.descendants((n, pos) => {
    if (!n.isText) return true;
    const type = n.marks.find((m) => m.type.name === "ajout") ? "ajout" : n.marks.find((m) => m.type.name === "suppression") ? "suppression" : null;
    if (!type) return false;
    const dernier = liste[liste.length - 1];
    if (dernier && dernier.type === type && dernier.a === pos) { dernier.a = pos + n.nodeSize; dernier.texte += n.text; }
    else liste.push({ type, de: pos, a: pos + n.nodeSize, texte: n.text });
    return false;
  });
  return liste;
}

/** Transaction qui accepte (`accepter = true` : ajouts gardés, suppressions effacées) ou rejette tout, ou seulement `[de, a]`. */
export function resoudreModifications(state, accepter, de = 0, a = state.doc.content.size) {
  const tr = state.tr;
  const mAjout = state.schema.marks.ajout;
  const mSupp = state.schema.marks.suppression;
  const aEffacer = [];
  state.doc.nodesBetween(de, a, (n, pos) => {
    if (!n.isText) return true;
    const dÀ = Math.max(pos, de), fÀ = Math.min(pos + n.nodeSize, a);
    if (fÀ <= dÀ) return false;
    const estAjout = n.marks.some((m) => m.type === mAjout);
    const estSupp = n.marks.some((m) => m.type === mSupp);
    if (estAjout && !accepter) aEffacer.push([dÀ, fÀ]);
    else if (estSupp && accepter) aEffacer.push([dÀ, fÀ]);
    return false;
  });
  tr.removeMark(de, a, mAjout);
  tr.removeMark(de, a, mSupp);
  for (const [x, y] of aEffacer.sort((p, q) => q[0] - p[0])) tr.delete(x, y);
  tr.setMeta(cleSuivi, true);
  return tr;
}

/** Texte « final » (ajouts gardés, suppressions retirées) d'un document, paragraphes séparés par une ligne vide. */
export function texteFinal(doc) {
  const blocs = [];
  doc.descendants((n) => {
    if (!n.isTextblock) return true;
    let s = "";
    n.forEach((c) => {
      if (c.isText) { if (!c.marks.some((m) => m.type.name === "suppression")) s += c.text; }
      else if (c.type.name === "hardBreak") s += "\n";
    });
    if (s.trim()) blocs.push(s);
    return false;
  });
  return blocs.join("\n\n");
}

/** Vrai si le HTML contient au moins une modification suivie. */
export const aDesModifications = (html) => /data-suivi="(ajout|suppression)"/.test(String(html || ""));

/**
 * Texte du volet AVEC ses modifications visibles en clair (pour le Co-pilote) : `[+ajouté+]` et `[-supprimé-]`.
 * Paragraphes séparés par une ligne vide. Même parcours que `texteFinal`.
 */
export function texteAnnote(doc) {
  const blocs = [];
  doc.descendants((n) => {
    if (!n.isTextblock) return true;
    let s = "";
    n.forEach((c) => {
      if (c.isText) {
        const m = c.marks.map((x) => x.type.name);
        s += m.includes("suppression") ? `[-${c.text}-]` : m.includes("ajout") ? `[+${c.text}+]` : c.text;
      } else if (c.type.name === "hardBreak") s += "\n";
    });
    if (s.trim()) blocs.push(s);
    return false;
  });
  return blocs.join("\n\n");
}
