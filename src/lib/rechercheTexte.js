/**
 * CURSUS — Rechercher / remplacer : moteur PUR (28/10/2026). Aucun accès à l'éditeur ni au réseau.
 * Recherche de TEXTE littéral (pas d'expressions régulières : un « ? » ou un « . » dans un livre est de la ponctuation).
 * Options : respecter la casse, mot entier, début de mot, fin de mot, accents significatifs. Par défaut on ignore casse ET accents (« ete » trouve « été »).
 * `plier` garde la LONGUEUR de la chaîne (un caractère → un caractère) : les positions trouvées sur le texte plié valent pour l'original.
 */

const lettre = /[\p{L}\p{N}_]/u;

/** Version « pliée » (sans accents, sans casse selon les options), de MÊME longueur que `s`. */
const APOSTROPHES = new Set(["\u2019", "\u2018", "\u02BC", "\u2032", "\u201B"]);
const GUILLEMETS_DOUBLES = new Set(["\u201C", "\u201D", "\u201F", "\u2033"]);
export function plier(s, { casse = false, accents = false } = {}) {
  let sortie = "";
  for (const c of String(s)) { // for…of itère par point de code : un caractère hors BMP compte pour 2 unités UTF-16 → on les remplit pareil
    let x = c;
    if (!accents) { const d = c.normalize("NFD")[0]; if (d && d.length === c.length) x = d; }
    if (!casse) { const l = x.toLowerCase(); if (l.length === x.length) x = l; }
    // Apostrophes et guillemets anglais typographiques = droits (comme Word) : « qu'un » trouve « qu’un » (29/11/2026, un extrait recopié d'un relevé ne se retrouvait pas).
    if (APOSTROPHES.has(x)) x = "'"; else if (GUILLEMETS_DOUBLES.has(x)) x = '"';
    sortie += x;
  }
  return sortie;
}

// ─── Caractères spéciaux (02/11/2026), à la façon de Word : « ^s », « ^t »… ─────────────────────────────────────────
// Dans un texte « à plat », les éléments qui ne sont pas du texte sont représentés par un caractère : tabulation → \t,
// saut de ligne → \n, note de bas de page → NOTE, image / autre élément → OBJET (voir rechercheEditeur.js et texteDuBloc).
export const NOTE = "\uE001";
export const OBJET = "\uFFFC";
const MOTIFS = { s: "[\\u00A0\\u202F]", t: "\\t", l: "\\n", n: "\\n", w: "[ \\t\\u00A0\\u202F]+", "?": "[^\\n]", "#": "\\d", $: "\\p{L}", f: NOTE, g: OBJET };
const NON_PRIS = { p: "marque de paragraphe", m: "saut de page" }; // pas encore pris en charge : annoncés, jamais ignorés en silence
const echapper = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Codes « ^x » non pris en charge présents dans la requête → ["^p (marque de paragraphe)", …]. */
export function jetonsNonPris(requete) {
  const q = String(requete ?? ""); const vus = [];
  for (let i = 0; i < q.length - 1; i++) {
    if (q[i] !== "^") continue;
    const c = q[i + 1].toLowerCase();
    if (NON_PRIS[c]) { const t = `^${c} (${NON_PRIS[c]})`; if (!vus.includes(t)) vus.push(t); }
    i += 1;
  }
  return vus;
}
export const contientJeton = (requete) => /\^[stlnw?#$fg^]/i.test(String(requete ?? ""));

/** Requête avec jetons → source d'expression régulière sur texte plié (les parties littérales sont pliées comme le texte). */
function sourceRegex(requete, options) {
  let src = "", litteral = "";
  const vider = () => { if (litteral) { src += echapper(plier(litteral, options)); litteral = ""; } };
  for (let i = 0; i < requete.length; i++) {
    const c = requete[i];
    if (c === "^" && i + 1 < requete.length) {
      const j = requete[i + 1].toLowerCase();
      if (j === "^") { litteral += "^"; i += 1; continue; }
      if (MOTIFS[j]) { vider(); src += MOTIFS[j]; i += 1; continue; }
    }
    litteral += c;
  }
  vider();
  return src;
}

// ─── « Ignorer les signes de ponctuation » / « Ignorer les espaces » (03/11/2026), comme dans Word ───
const ESPACE = /[\s\u00A0\u202F]/u;
const PONCTUATION = /[\p{P}\p{S}]/u;
const negligeable = (c, options) => c !== NOTE && c !== OBJET && ((options.ignorerEsp && ESPACE.test(c)) || (options.ignorerPonct && PONCTUATION.test(c)));

/** Recherche en ignorant espaces et/ou ponctuation, dans le texte ET dans la requête (ignorée avec des jetons « ^ »).
 *  Les limites de mot sont contrôlées sur le texte d'origine. Une occurrence commence et finit toujours sur un caractère retenu. */
function trouverEnIgnorant(texte, q, options) {
  const t = plier(texte, options); if (t.length !== String(texte).length) return [];
  const garder = (s) => { let r = ""; const idx = []; for (let i = 0; i < s.length; i++) if (!negligeable(s[i], options)) { r += s[i]; idx.push(i); } return { r, idx }; };
  const { r: tr, idx } = garder(t);
  const qp = garder(plier(q, options)).r;
  if (!qp) return [];
  const debutOk = (i) => i === 0 || !lettre.test(t[i - 1]);
  const finOk = (fin) => fin >= t.length || !lettre.test(t[fin]);
  const res = []; let i = 0;
  while ((i = tr.indexOf(qp, i)) !== -1) {
    const debut = idx[i], fin = idx[i + qp.length - 1] + 1;
    const ok = (!(options.motEntier || options.debutMot) || debutOk(debut)) && (!(options.motEntier || options.finMot) || finOk(fin));
    if (ok) { res.push({ debut, fin }); i += qp.length; } else i += 1;
  }
  return res;
}

/** → [{ debut, fin }] (indices dans `texte`), occurrences qui ne se chevauchent pas. */
export function trouver(texte, requete, options = {}) {
  const q = String(requete ?? "");
  if (!q) return [];
  if ((options.ignorerPonct || options.ignorerEsp) && !contientJeton(q)) return trouverEnIgnorant(texte, q, options);
  const t = plier(texte, options);
  if (t.length !== String(texte).length) return []; // garde-fou : un pliage qui changerait la longueur fausserait les positions
  const res = [];
  // Mot entier = début ET fin de mot ; « début de mot » : « temp » trouve « temps », « température » mais pas « longtemps » ; « fin de mot » : l'inverse.
  const debutOk = (i) => i === 0 || !lettre.test(t[i - 1]);
  const finOk = (fin) => fin >= t.length || !lettre.test(t[fin]);
  const ok = (i, fin) => (!(options.motEntier || options.debutMot) || debutOk(i)) && (!(options.motEntier || options.finMot) || finOk(fin));
  // Espaces souples (29/11/2026) : une suite d'espaces de la requête trouve n'importe quelle suite d'espaces, d'insécables ou de sauts de ligne du texte
  // (un extrait copié d'un relevé n'avait qu'une espace là où le chapitre a un saut de ligne, ou un insécable devant « : »). Mots séparés par un blanc seulement.
  const souple = !contientJeton(q) && /[^\s\u00A0\u202F][\s\u00A0\u202F]+[^\s\u00A0\u202F]/u.test(q);
  if (contientJeton(q) || souple) {
    let re;
    try {
      const src = souple
        ? q.split(/([\s\u00A0\u202F]+)/u).map((x, k) => (k % 2 ? "[\\s\\u00A0\\u202F]+" : echapper(plier(x, options)))).join("")
        : sourceRegex(q, options);
      re = new RegExp(src, "gu");
    } catch { return []; }
    let m;
    while ((m = re.exec(t)) !== null) {
      if (!m[0].length) { re.lastIndex += 1; continue; }
      const fin = m.index + m[0].length;
      if (ok(m.index, fin)) res.push({ debut: m.index, fin }); else re.lastIndex = m.index + 1;
    }
    return res;
  }
  const r = plier(q, options);
  if (r.length !== q.length) return [];
  let i = 0;
  while ((i = t.indexOf(r, i)) !== -1) {
    const fin = i + r.length;
    if (ok(i, fin)) { res.push({ debut: i, fin }); i = fin; } else i += 1;
  }
  return res;
}

/** Texte de remplacement : « ^s » espace insécable, « ^t » tabulation, « ^l » saut de ligne, « ^^ » un « ^ », « ^& » le texte trouvé. */
export function developperRemplacement(remplacement, trouve = "") {
  const r = String(remplacement ?? "");
  if (!r.includes("^")) return r;
  return r.replace(/\^([stln^&])/gi, (_, c) => ({ s: "\u00A0", t: "\t", l: "\n", n: "\n", "^": "^", "&": trouve }[c.toLowerCase()]));
}

/** Pour l'AFFICHAGE d'un extrait : les caractères de remplacement internes deviennent lisibles. */
export const lisible = (s) => String(s).replace(/\t/g, "→").replace(/\n/g, "↵").replace(new RegExp(NOTE, "g"), "¹").replace(new RegExp(OBJET, "g"), "▣").replace(/\u00A0|\u202F/g, "°");

/** Remplace toutes les occurrences dans une chaîne → { texte, n }. */
export function remplacerTout(texte, requete, remplacement, options = {}) {
  const occ = trouver(texte, requete, options);
  if (!occ.length) return { texte, n: 0 };
  let sortie = "", curseur = 0;
  for (const { debut, fin } of occ) { sortie += texte.slice(curseur, debut) + developperRemplacement(remplacement, texte.slice(debut, fin)); curseur = fin; }
  return { texte: sortie + texte.slice(curseur), n: occ.length };
}

const BLOCS = "p, h1, h2, h3, h4, h5, h6, li, blockquote";

/** Blocs de texte d'un document HTML : [{ texte }] (chaque bloc = un paragraphe, un titre, un item de liste…). */
export function blocsDeHtml(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const feuilles = [...doc.body.querySelectorAll(BLOCS)].filter((el) => !el.querySelector(BLOCS));
  return feuilles.map((el) => ({ texte: texteDuBloc(el) })).filter((b) => b.texte);
}

/** Texte « à plat » d'un bloc : <br> → \n, tabulation → \t, note → NOTE, image → OBJET (comme dans l'éditeur). */
function texteDuBloc(el) {
  if (!el.querySelector("br, span[data-tab], span[data-note], img")) return el.textContent || "";
  const copie = el.cloneNode(true);
  const doc = el.ownerDocument;
  const remplacer = (sel, car) => copie.querySelectorAll(sel).forEach((x) => x.replaceWith(doc.createTextNode(car)));
  remplacer("br", "\n"); remplacer("span[data-tab]", "\t"); remplacer("span[data-note]", NOTE); remplacer("img", OBJET);
  return copie.textContent || "";
}

const extraitAutour = (texte, o) => ({ avant: lisible(texte.slice(Math.max(0, o.debut - 35), o.debut)), trouve: lisible(texte.slice(o.debut, o.fin)), apres: lisible(texte.slice(o.fin, o.fin + 35)) });

// ─── Recherche par mise en forme dans le HTML (03/11/2026) : mêmes clés que FILTRES_FORMAT (rechercheEditeur.js) ───
const FORMES_HTML = {
  gras: (el) => /^(STRONG|B)$/.test(el.tagName), italique: (el) => /^(EM|I)$/.test(el.tagName), souligne: (el) => el.tagName === "U",
  barre: (el) => /^(S|DEL|STRIKE)$/.test(el.tagName), surligne: (el) => el.tagName === "MARK", indice: (el) => el.tagName === "SUB", exposant: (el) => el.tagName === "SUP",
  couleur: (el) => !!el.style?.color, police: (el) => !!el.style?.fontFamily, taille: (el) => !!el.style?.fontSize,
};
export const filtresHtmlActifs = (options = {}) => Object.keys(FORMES_HTML).filter((k) => options.format?.[k]);

/** Texte à plat d'un bloc + pour chaque caractère l'ensemble des mises en forme qu'il porte. → { texte, formes: Set[] } */
function texteEtFormes(el) {
  const doc = el.ownerDocument; const copie = el.cloneNode(true);
  const speciaux = new Set(); // nœuds créés pour un élément spécial : sans mise en forme, ils interrompent les suites
  const remplacer = (sel, car) => copie.querySelectorAll(sel).forEach((x) => { const t = doc.createTextNode(car); speciaux.add(t); x.replaceWith(t); });
  remplacer("br", "\n"); remplacer("span[data-tab]", "\t"); remplacer("span[data-note]", NOTE); remplacer("img", OBJET);
  let texte = ""; const formes = [];
  const marcheur = doc.createTreeWalker(copie, NodeFilter.SHOW_TEXT); let nd;
  while ((nd = marcheur.nextNode())) {
    const cles = new Set();
    for (let a = nd.parentElement; a && a !== copie.parentNode; a = a.parentElement) for (const [k, f] of Object.entries(FORMES_HTML)) if (f(a)) cles.add(k);
    const special = speciaux.has(nd);
    for (let i = 0; i < nd.data.length; i++) { formes.push(special ? new Set() : cles); }
    texte += nd.data;
  }
  return { texte, formes };
}

/** Occurrences d'un HTML qui portent TOUTES les mises en forme demandées → [{ texte, debut, fin }]. Requête vide : suites continues. */
function occurrencesFormatees(html, requete, options) {
  const filtres = filtresHtmlActifs(options); const res = [];
  if (!html) return res;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const feuilles = [...doc.body.querySelectorAll(BLOCS)].filter((el) => !el.querySelector(BLOCS));
  for (const el of feuilles) {
    const { texte, formes } = texteEtFormes(el);
    const ok = (i) => filtres.every((k) => formes[i]?.has(k));
    if (!requete) {
      let i = 0;
      while (i < texte.length) { if (!ok(i)) { i++; continue; } let j = i; while (j < texte.length && ok(j)) j++; res.push({ texte, debut: i, fin: j }); i = j; }
    } else for (const o of trouver(texte, requete, options)) { let tous = true; for (let i = o.debut; i < o.fin; i++) if (!ok(i)) { tous = false; break; } if (tous) res.push({ texte, debut: o.debut, fin: o.fin }); }
  }
  return res;
}

/** Titre d'un chapitre / d'une partie → { n, extrait } (n = nombre d'occurrences). */
export function chercherDansTitre(titre, requete, options = {}) {
  const occ = trouver(titre || "", requete, options);
  return { n: occ.length, extrait: occ.length ? extraitAutour(titre, occ[0]) : null };
}

/**
 * Notes de bas de page d'un HTML → [{ element, texte }]. Le texte d'une note est écrit DEUX fois par l'éditeur : `data-texte`
 * (affichage) et `texte` (relu au rechargement par TipTap) — les deux doivent rester identiques, voir `ecrireTexteNote`.
 */
function notesDeDoc(doc) {
  return [...doc.body.querySelectorAll("span[data-note]")].map((element) => ({ element, texte: element.getAttribute("texte") || element.getAttribute("data-texte") || "" })).filter((x) => x.texte);
}
const ecrireTexteNote = (element, texte) => { element.setAttribute("texte", texte); element.setAttribute("data-texte", texte); };

/**
 * Résumé d'un chapitre pour la recherche dans tout le livre → { n, extraits: [{ avant, trouve, apres, note? }] }
 * Une NOTE de bas de page compte pour UNE occurrence (tous ses « chat » sont remplacés d'un coup, comme dans l'éditeur).
 */
export function chercherDansHtml(html, requete, options = {}, maxExtraits = 3) {
  let n = 0; const extraits = [];
  if (filtresHtmlActifs(options).length) { // mise en forme demandée : notes et titres ne sont pas concernés
    const occ = occurrencesFormatees(html, requete, options);
    return { n: occ.length, extraits: occ.slice(0, maxExtraits).map((o) => extraitAutour(o.texte, o)) };
  }
  if (html) {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
    for (const { texte } of notesDeDoc(doc)) {
      const occ = trouver(texte, requete, options);
      if (!occ.length) continue;
      n += 1;
      if (extraits.length < maxExtraits) extraits.push({ ...extraitAutour(texte, occ[0]), note: true });
    }
  }
  for (const { texte } of blocsDeHtml(html)) {
    const occ = trouver(texte, requete, options);
    n += occ.length;
    for (const o of occ) {
      if (extraits.length >= maxExtraits) break;
      extraits.push(extraitAutour(texte, o));
    }
  }
  return { n, extraits };
}

/**
 * Remplace dans un HTML en réécrivant les NŒUDS DE TEXTE un à un (la mise en forme, les images, les notes restent intactes).
 * Une occurrence qui chevauche deux mises en forme (moitié en gras, moitié normal) ne peut pas être remplacée sans la défaire :
 * elle est COMPTÉE à part (`aLaMain`) pour que l'auteur·ice la traite à la main. → { html, n, aLaMain }
 */
export function remplacerDansHtml(html, requete, remplacement, options = {}) {
  if (!html) return { html, n: 0, aLaMain: 0 };
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const marcheur = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const noeuds = []; let courant;
  while ((courant = marcheur.nextNode())) noeuds.push(courant);
  let n = 0;
  for (const nd of noeuds) {
    const r = remplacerTout(nd.data, requete, remplacement, options);
    if (r.n) { nd.data = r.texte; n += r.n; }
  }
  for (const { element, texte } of notesDeDoc(doc)) { // notes de bas de page : une note = une occurrence
    const r = remplacerTout(texte, requete, remplacement, options);
    if (r.n) { ecrireTexteNote(element, r.texte); n += 1; }
  }
  // Occurrences restantes à cheval sur plusieurs nœuds (comptées après coup, sur le texte de chaque bloc)
  let restantes = 0;
  for (const { texte } of blocsDeHtml(doc.body.innerHTML)) restantes += trouver(texte, requete, options).length;
  // Si le remplacement contient lui-même la requête (ex. « chat » → « chaton chat »), ces occurrences ne sont pas « à la main » : on les ignore.
  const aLaMain = trouver(remplacement, requete, options).length ? 0 : restantes;
  return { html: doc.body.innerHTML, n, aLaMain };
}

/** Aplati une structure imbriquée { id, titre, texte, zone, enfants } dans l'ordre de lecture. */
export function aplatirStructure(structure = [], profondeur = 0) {
  return structure.flatMap((n) => [{ id: n.id, titre: n.titre, type: n.type, zone: n.zone || "corps", texte: n.texte || "", profondeur }, ...aplatirStructure(n.enfants || [], profondeur + 1)]);
}
