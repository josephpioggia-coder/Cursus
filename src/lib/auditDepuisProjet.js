/**
 * CURSUS — Construire un audit CursAudit directement depuis un livre de CursEdit (06/12/2026)
 * ======================================================================================
 * Demande de Joseph : ne plus réimporter le Word complet pour auditer ; le découpage vient des chapitres réels du livre.
 *
 * Produit EXACTEMENT les mêmes structures que `regrouperParNiveaux()` (segmenterCursAudit.js) :
 *   unités    : tableau de textes (un paragraphe = une unité ; un titre interne est préfixé à l'unité suivante)
 *   images    : tableau PARALLÈLE à `unités` (URLs publiques déjà dans le bucket `images-manuscrits`)
 *   chapitres : [{ titre, indexPremièreUnité, nombreUnités, mots }] → `audits.chapitres_detectes`
 * donc `auditsAPI.créer()` et `auditsAPI.remplacerContenu()` s'en servent sans changement.
 *
 * Règles :
 *  - seuls les nœuds de la zone « corps » (jamais réserve, notes de cadrage, brouillons) ; les nœuds de type « note » sont ignorés ;
 *  - un nœud de type « scene » est rattaché au chapitre qui le contient (un seul « chapitre » d'audit par chapitre) ; partie et chapitre
 *    ouvrent chacun une entrée (une partie qui a du texte propre en a donc une) ; une entrée sans aucune unité n'est pas gardée ;
 *  - notes de bas de page, tabulations, sauts de ligne : le texte des notes n'est PAS transmis (comme la recherche et les statistiques) ;
 *  - une image seule sur sa ligne est reportée sur l'unité suivante plutôt que perdue ; seules les URL http(s) sont gardées.
 *
 * Module PUR (sauf `lireBlocsHtml`, qui utilise DOMParser) : `lire` est injectable pour les tests.
 */

// Même valeur que segmenterCursAudit.js (non importé : ce fichier-là charge supabase, inutile ici et gênant pour les tests).
export const LONGUEUR_MIN_UNITE = 20;

const BLOCS = "p, h1, h2, h3, h4, h5, h6, li, blockquote";

const compacter = (s) => String(s || "").replace(/\s+/g, " ").trim();

/** HTML d'un chapitre → [{ type: "texte" | "titre" | "image", texte, images }] dans l'ordre du document. */
export function lireBlocsHtml(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const sortie = [];
  const url = (i) => i.getAttribute("src") || "";
  const urls = (liste) => liste.map(url).filter((u) => /^https?:\/\//i.test(u));
  for (const el of doc.body.querySelectorAll(`${BLOCS}, img`)) {
    if (el.tagName === "IMG") {
      const parent = el.closest(BLOCS);
      if (parent && !parent.querySelector(BLOCS)) continue; // image d'un bloc feuille : prise avec son bloc
      sortie.push({ type: "image", texte: "", images: urls([el]) });
      continue;
    }
    if (el.querySelector(BLOCS)) continue; // bloc non feuille (ex. citation qui contient des paragraphes)
    const images = urls([...el.querySelectorAll("img")]);
    const copie = el.cloneNode(true);
    copie.querySelectorAll("br, span[data-tab]").forEach((x) => x.replaceWith(doc.createTextNode(" ")));
    copie.querySelectorAll("span[data-note], img").forEach((x) => x.remove());
    sortie.push({ type: /^H[1-6]$/.test(el.tagName) ? "titre" : "texte", texte: compacter(copie.textContent), images });
  }
  return sortie;
}

/** Nœuds à plat d'un projet (table `noeuds`) → liste dans l'ordre de lecture, corps seulement, avec profondeur. */
export function nœudsDuCorpsEnOrdre(nœuds) {
  const ids = new Set((nœuds || []).map((n) => n.id));
  const enfants = new Map();
  for (const n of nœuds || []) {
    const cle = n.parent_id && ids.has(n.parent_id) ? n.parent_id : null;
    if (!enfants.has(cle)) enfants.set(cle, []);
    enfants.get(cle).push(n);
  }
  for (const liste of enfants.values()) liste.sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
  const sortie = [];
  const visiter = (n) => {
    if ((n.zone || "corps") !== "corps" || n.type === "note") return; // tout le sous-arbre est écarté
    sortie.push(n);
    for (const e of enfants.get(n.id) || []) visiter(e);
  };
  for (const r of enfants.get(null) || []) visiter(r);
  return sortie;
}

/**
 * @param nœuds   lignes de `noeuds` pour un projet (id, parent_id, type, titre, ordre, texte, zone)
 * @param options { lire } : HTML → blocs (injectable)
 * @returns { unités, images, chapitres, nombreImages, nœudsSansTexte: [titres] }
 */
export function construireAuditDepuisNœuds(nœuds, { lire = lireBlocsHtml } = {}) {
  const unités = [];
  const images = [];
  const chapitres = [];
  const nœudsSansTexte = [];
  let courant = null;
  let imagesEnAttente = [];

  const fermer = () => { if (courant && courant.nombreUnités > 0) chapitres.push(courant); courant = null; };
  const ouvrir = (titre) => {
    fermer();
    courant = { titre: compacter(titre) || "(sans titre)", indexPremièreUnité: unités.length, nombreUnités: 0, mots: 0 };
  };

  for (const n of nœudsDuCorpsEnOrdre(nœuds)) {
    if (n.type !== "scene" || !courant) ouvrir(n.titre);
    const avant = unités.length;
    let titresEnAttente = "";
    for (const b of lire(n.texte || "")) {
      if (b.type === "image") { imagesEnAttente = imagesEnAttente.concat(b.images || []); continue; }
      if (b.type === "titre") {
        if (b.texte) titresEnAttente = titresEnAttente ? `${titresEnAttente}\n${b.texte}` : b.texte;
        imagesEnAttente = imagesEnAttente.concat(b.images || []);
        continue;
      }
      const imgs = b.images || [];
      if ((b.texte || "").length >= LONGUEUR_MIN_UNITE || imgs.length > 0) {
        const texte = titresEnAttente ? `${titresEnAttente}\n${b.texte}` : b.texte;
        titresEnAttente = "";
        unités.push(texte);
        images.push(imagesEnAttente.concat(imgs));
        imagesEnAttente = [];
        courant.nombreUnités += 1;
        courant.mots += texte.split(/\s+/).filter(Boolean).length;
      }
    }
    if (unités.length === avant && n.type !== "partie") nœudsSansTexte.push(compacter(n.titre) || "(sans titre)");
  }
  fermer();
  // Images restées sans unité derrière elles (fin du livre) : rattachées à la dernière unité plutôt que perdues.
  if (imagesEnAttente.length > 0 && images.length > 0) images[images.length - 1] = images[images.length - 1].concat(imagesEnAttente);

  return { unités, images, chapitres, nombreImages: images.reduce((a, l) => a + l.length, 0), nœudsSansTexte };
}
