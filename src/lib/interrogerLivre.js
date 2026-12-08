/**
 * CURSUS — « Interroger le livre » (26/11/2026) : poser une question à TOUT le livre (tous les chapitres du projet) et obtenir un relevé
 * classé, avec citations exactes, chapitre et voix. MOTEUR PUR (aucun accès réseau ni DOM sauf `blocsDeHtml` injectable).
 *
 * Méthode (voir CLAUDE.md, section « Interroger le livre ») :
 *   1. passages numérotés (un paragraphe = un passage) à partir des chapitres ;
 *   2. mots à chercher (corrigeables) → REPÉRAGE GRATUIT, sans IA, avec le nombre de passages par mot ;
 *   3. DEVIS (tokens estimés, équivalent en « analyses ») avant tout appel payant ;
 *   4. lecture par LOTS : l'IA classe chaque passage repéré (catégorie, NOMMÉ/DÉDUIT, citation exacte, voix) ;
 *   5. VÉRIFICATION PAR LE CODE : une citation qui n'existe pas mot pour mot dans le passage cité est écartée et comptée ;
 *   6. synthèse par catégorie.
 * Rien de ce que dit l'IA n'est montré sans cette vérification.
 */
import { blocsDeHtml, NOTE, OBJET } from "./rechercheTexte.js";

// Estimation de page (Cursus n'a pas de pagination réelle avant l'export Word) : approximative, à ± quelques pages.
const CARACTERES_PAR_PAGE = 1800;

// ─── 1. Passages ─────────────────────────────────────────────────────────────

/**
 * @param nœuds   [{ id, titre, type, zone, texte(HTML), profondeur }] (voir aplatirStructure, rechercheTexte.js)
 * @param options { horsCorps: false (inclure réserve, notes, brouillons), blocs: fonction HTML → [{texte}] (injectable pour les tests) }
 * @returns [{ cle, nœudId, titreNœud, rang, ordre, texte }]  — `ordre` = rang global dans le livre
 */
export function passagesDuLivre(nœuds, { horsCorps = false, blocs = blocsDeHtml } = {}) {
  const sortie = [];
  let cumul = 0; // caractères depuis le début du livre : sert à ESTIMER la page (≈ 1 800 car. par page, comme l'éditeur)
  for (const n of nœuds || []) {
    if (!horsCorps && (n.zone || "corps") !== "corps") continue;
    let rang = 0;
    for (const b of blocs(n.texte || "")) {
      const texte = String(b.texte || "").replace(new RegExp(`[${NOTE}${OBJET}]`, "g"), " ").replace(/\s+/g, " ").trim();
      if (!/\p{L}/u.test(texte)) continue;
      rang += 1;
      const page = Math.floor(cumul / CARACTERES_PAR_PAGE) + 1;
      cumul += texte.length;
      sortie.push({ cle: `${n.id}#${rang}`, nœudId: n.id, titreNœud: n.titre || "(sans titre)", rang, page, ordre: sortie.length, texte });
    }
  }
  return sortie;
}

// ─── 2. Mots à chercher et repérage gratuit ──────────────────────────────────

export const sansAccents = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘ʼ]/g, "'").toLowerCase();
const échapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Saisie libre → termes. Séparateurs : virgule, point-virgule, retour à la ligne. Un terme cherche tous les mots qui COMMENCENT ainsi
 * (« aim » trouve aime, aimer, aimons ; « amour » trouve amoureux, amoureusement) ; « =mot » cherche le mot exact. Plusieurs mots : une expression.
 */
export function analyserTermes(saisie) {
  const vus = new Set(); const termes = [];
  for (const brut0 of String(saisie || "").split(/[,;\n]+/)) {
    const brut = brut0.trim(); if (!brut) continue;
    const exact = brut.startsWith("=");
    const norme = sansAccents(exact ? brut.slice(1) : brut).replace(/\s+/g, " ").trim();
    if (norme.length < 2 || vus.has((exact ? "=" : "") + norme)) continue;
    vus.add((exact ? "=" : "") + norme);
    const corps = échapper(norme).replace(/ /g, "\\s+");
    termes.push({ brut, exact, motif: new RegExp(`(?<![\\p{L}\\p{N}])${corps}${exact ? "(?![\\p{L}\\p{N}])" : ""}`, "u") });
  }
  return termes;
}

/**
 * Extrait du passage CENTRÉ sur le premier mot cherché trouvé (≈ `largeur` caractères, coupé aux espaces, « … » aux bouts coupés).
 * Sert à montrer POURQUOI un passage est repéré : le mot doit être visible (retour de Joseph, 26/11/2026 : un aperçu qui
 * commence au début du paragraphe ne montre pas le mot, donc « ne sert à rien »).
 * @returns { extrait, mot } — `mot` = le fragment du texte original qui correspond au terme ; extrait vide si introuvable.
 */
export function extraitAutourDuTerme(texte, motifs, largeur = 150) {
  const t = String(texte || "");
  const pl = sansAccents(t);
  if (pl.length !== t.length) return { extrait: t.length > largeur ? `${t.slice(0, largeur).replace(/\s+\S*$/, "")}…` : t, mot: "" };
  let m = null;
  for (const re of motifs) { const r = re.exec(pl); if (r && (!m || r.index < m.index)) m = r; }
  if (!m) return { extrait: "", mot: "" };
  const mot = t.slice(m.index, m.index + m[0].length);
  if (t.length <= largeur) return { extrait: t, mot };
  let a = Math.max(0, m.index - Math.floor((largeur - m[0].length) / 2));
  let b = Math.min(t.length, a + largeur);
  a = Math.max(0, b - largeur);
  if (a > 0) { const e = t.indexOf(" ", a); if (e !== -1 && e < m.index) a = e + 1; }
  if (b < t.length) { const e = t.lastIndexOf(" ", b); if (e > m.index + m[0].length) b = e; }
  return { extrait: `${a > 0 ? "…" : ""}${t.slice(a, b).trim()}${b < t.length ? "…" : ""}`, mot };
}

/** → { candidats: passages + `termes` (libellés trouvés) + `extrait` (autour du mot) + `mot`, parTerme: { brut: n }, total } */
export function repérer(passages, termes) {
  const parTerme = Object.fromEntries(termes.map((t) => [t.brut, 0]));
  const candidats = [];
  for (const p of passages) {
    const t = sansAccents(p.texte);
    const trouvés = termes.filter((x) => x.motif.test(t)).map((x) => x.brut);
    if (!trouvés.length) continue;
    for (const b of trouvés) parTerme[b] += 1;
    const { extrait, mot } = extraitAutourDuTerme(p.texte, termes.filter((x) => trouvés.includes(x.brut)).map((x) => x.motif));
    candidats.push({ ...p, termes: trouvés, extrait, mot });
  }
  return { candidats, parTerme, total: passages.length };
}

// ─── 3. Devis ────────────────────────────────────────────────────────────────

export const CARACTERES_PAR_TOKEN = 3.5;       // estimation pour du français (non mesurée finement)
export const TOKENS_PAR_ANALYSE = 11666;       // une analyse moyenne du Co-pilote (mesuré, 15/11/2026 — voir CLAUDE.md)
export const TAILLE_LOT = 14000;               // caractères de passages par appel
const TOKENS_CONSIGNE = 900;                   // consigne envoyée à chaque lot
const TOKENS_SORTIE_PAR_PASSAGE = 55;

export function devis(candidats, tailleLot = TAILLE_LOT) {
  const caracteres = candidats.reduce((a, p) => a + p.texte.length + 12, 0);
  const lots = découperEnLots(candidats, tailleLot).length;
  const entrée = Math.ceil(caracteres / CARACTERES_PAR_TOKEN) + lots * TOKENS_CONSIGNE;
  const sortie = candidats.length * TOKENS_SORTIE_PAR_PASSAGE;
  const total = entrée + sortie;
  return { passages: candidats.length, caracteres, lots, tokensEntrée: entrée, tokensSortie: sortie, tokensTotal: total, analyses: Math.round((total / TOKENS_PAR_ANALYSE) * 10) / 10 };
}

export function découperEnLots(candidats, tailleLot = TAILLE_LOT) {
  const lots = []; let courant = []; let car = 0;
  for (const p of candidats) {
    const n = p.texte.length + 12;
    if (courant.length && car + n > tailleLot) { lots.push(courant); courant = []; car = 0; }
    courant.push(p); car += n;
  }
  if (courant.length) lots.push(courant);
  return lots;
}

// ─── 4. Consignes et lecture des réponses ────────────────────────────────────

export function analyserCatégories(saisie) {
  return String(saisie || "").split("\n").map((l) => l.replace(/^[\s\-•*\d.)]+/, "").trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(":");
    return i > 0 ? { nom: l.slice(0, i).trim(), description: l.slice(i + 1).trim() } : { nom: l, description: "" };
  });
}
export const catégoriesEnTexte = (cats) => cats.map((c) => (c.description ? `${c.nom} : ${c.description}` : c.nom)).join("\n");
const clé = (s) => sansAccents(s).replace(/\[[^\]]*\]/g, "").replace(/^[a-z]\s*[.)]\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();

export function construireConsigneTermes() {
  return [
    "Tu aides à interroger un livre. On te donne une QUESTION ; tu proposes les mots à chercher dans le texte pour retrouver les passages concernés.",
    "Réponds par UNE seule ligne : des mots ou débuts de mots séparés par des virgules, en minuscules, sans accents obligatoires, sans commentaire.",
    "Règles : 8 à 20 termes ; pour un verbe ou un nom, écris sa racine (« aim » pour aime, aimer, aimons ; « amour » pour amoureux, amoureusement) ; inclus les synonymes proches et les expressions courantes (« présence amoureuse ») ; pas de mots vides (le, de, et).",
  ].join("\n");
}
export function analyserTermesProposés(texte) {
  return String(texte || "").split(/[\n,;]+/).map((t) => t.replace(/^[\s\-•*\d.)]+|["«»]/g, "").trim()).filter((t) => t.length >= 2).slice(0, 30).join(", ");
}

const BLOC_PASSAGES = (lot) => lot.map((p, i) => `[P${i + 1}] ${p.texte}`).join("\n\n");

export function construireConsigneCatégories(question) {
  return [
    "Tu aides un·e auteur·ice ou un·e éditeur·ice à classer des passages d'un livre qui répondent à UNE question.",
    `QUESTION : ${question}`,
    "On te donne un échantillon de passages numérotés [P1]… Propose 6 à 12 CATÉGORIES, distinctes, qui permettent de ranger ce que le livre dit en réponse à la question.",
    "Format : une catégorie par ligne, « Nom court : description en une phrase », sans numérotation, sans autre texte.",
    "Appuie-toi sur ce que les passages disent, pas sur des généralités. Si l'auteur·ice emploie un nom pour une catégorie, reprends ce nom. Ajoute au plus une catégorie « Autre ».",
  ].join("\n");
}

export function construireConsigneClassement(question, catégories) {
  const liste = catégories.length ? catégories.map((c) => `- ${c.nom}${c.description ? " : " + c.description : ""}`).join("\n") : "- Passages pertinents";
  return [
    "Tu es un assistant de relecture éditoriale. Tu relèves, dans un livre, les passages qui répondent à UNE question. Tu lis des passages numérotés [P1]… extraits du livre ; la plupart ne répondent pas à la question.",
    `QUESTION : ${question}`,
    `CATÉGORIES (utilise exactement ces noms) :\n${liste}`,
    "Pour CHAQUE passage, écris UNE ligne, dans l'ordre, sans aucun autre texte :",
    "- passage pertinent : [Pn] CATÉGORIE ; AUTRE CATÉGORIE | NOMMÉ ou DÉDUIT | « citation » | VOIX",
    "- passage non pertinent : [Pn] HORS_SUJET",
    "Règles :",
    "- « citation » : recopie MOT POUR MOT 4 à 35 mots du passage, sans rien corriger ni changer à la ponctuation. Plusieurs morceaux : sépare-les par […]. N'invente jamais une citation.",
    "- NOMMÉ : l'auteur·ice emploie elle-même le mot ou l'expression qui désigne la catégorie. DÉDUIT : tu la déduis d'une scène, d'un récit ou d'une image. En cas de doute : DÉDUIT.",
    "- VOIX : AUTEUR si c'est la voix de l'auteur·ice du livre. Sinon « AUTRE : » suivi de qui parle (préface de…, citation d'un auteur cité, témoignage d'une personne, participant, personnage). Une préface, une citation attribuée à un tiers ou un témoignage rapporté ne sont PAS la voix de l'auteur·ice.",
    "- Un passage peut relever de plusieurs catégories (sépare-les par « ; »). Ne force pas : un mot qui n'a pas le sens de la question (par exemple « j'aime dire » au sens d'apprécier) = HORS_SUJET.",
    "- Tu classes ce que le texte dit : n'interprète ni la psychologie ni les intentions de l'auteur·ice, ne conclus rien.",
    "- Le livre peut contenir des récits de violences, y compris sexuelles : traite-les avec sobriété ; choisis comme citation un extrait qui répond à la question sans détail explicite.",
    "- Ne saute aucun passage et ne change pas leur numéro.",
  ].join("\n");
}
export const blocPassagesPourLot = BLOC_PASSAGES;

/** Lignes « [Pn] … » → [{ n, horsSujet, catégories[], nature, citation, voix }] */
export function analyserClassement(texte) {
  const sortie = [];
  for (const ligne of String(texte || "").split("\n")) {
    const m = ligne.match(/^\s*[-•*]?\s*\[?P(\d+)\]?\s*[:\-–]?\s*(.*)$/i);
    if (!m) continue;
    const n = parseInt(m[1], 10); const reste = m[2].trim();
    if (/^HORS[\s_-]*SUJET/i.test(reste)) { sortie.push({ n, horsSujet: true }); continue; }
    const parts = reste.split("|").map((x) => x.trim());
    if (parts.length < 3) continue;
    const catégories = parts[0].split(/\s*;\s*/).map((x) => x.trim()).filter(Boolean);
    const nature = /^nomm/i.test(parts[1]) ? "NOMMÉ" : "DÉDUIT";
    let citation, voix;
    if (parts.length >= 4) { voix = parts[parts.length - 1]; citation = parts.slice(2, -1).join("|"); } else { citation = parts[2]; voix = ""; }
    citation = citation.replace(/^[«"“\s]+|[»"”\s]+$/g, "").trim();
    voix = /^auteur/i.test(voix) ? "AUTEUR" : voix.replace(/^autre\s*:\s*/i, "").trim() || "non précisée";
    if (!catégories.length || !citation) continue;
    sortie.push({ n, horsSujet: false, catégories, nature, citation, voix });
  }
  return sortie;
}

// ─── 5. Vérification mécanique des citations ────────────────────────────────

const normeCitation = (s) => String(s || "").replace(/[’‘ʼ]/g, "'").replace(/[“”«»]/g, '"').replace(/[  ]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

/** Vrai si CHAQUE morceau de la citation (séparés par […] ou …) figure tel quel dans le passage. */
export function citationPrésente(citation, texte) {
  const t = normeCitation(texte);
  const morceaux = String(citation || "").split(/\s*(?:\[\s*(?:…|\.\.\.)\s*\]|…|\.\.\.)\s*/).map(normeCitation).map((m) => m.replace(/^["\s,;]+|["\s]+$/g, "")).filter((m) => m.length >= 3);
  if (!morceaux.length || morceaux.join("").length < 8) return false;
  return morceaux.every((m) => t.includes(m));
}

// ─── 6. Exécution par lots ───────────────────────────────────────────────────

/**
 * @param appel  async (système, utilisateur, maxTokens, signal) → { texte, tronque }  (appelClaude en production, simulé en test)
 * @returns { items[], horsSujet, écartées[], nonTraités[], erreurs[] }
 */
export async function lancerRelevé({ question, catégories, candidats, appel, signal, onProgression, detecterRefus = () => false, tailleLot = TAILLE_LOT }) {
  const noms = catégories.length ? catégories : [{ nom: "Passages pertinents", description: "" }];
  const consigne = construireConsigneClassement(question, noms);
  const items = []; const écartées = []; const nonTraités = []; const erreurs = [];
  let horsSujet = 0; let faits = 0;
  const lots = découperEnLots(candidats, tailleLot);

  const traiter = async (lot, profondeur = 0) => {
    if (signal?.aborted) throw Object.assign(new Error("annulé"), { name: "AbortError" });
    let r;
    try { r = await appel(consigne, BLOC_PASSAGES(lot), 4500, signal); }
    catch (e) { if (e?.name === "AbortError") throw e; erreurs.push(e?.message || "Erreur."); nonTraités.push(...lot.map((p) => p.cle)); return; }
    if (detecterRefus(r.texte)) { erreurs.push("L'IA a décliné de traiter un lot de passages."); nonTraités.push(...lot.map((p) => p.cle)); return; }
    const lignes = analyserClassement(r.texte);
    // Réponse tronquée : on coupe le lot en deux et on recommence (une seule fois par niveau), plutôt que de perdre la fin.
    if (r.tronque && lot.length > 1 && profondeur < 2) {
      const m = Math.ceil(lot.length / 2);
      await traiter(lot.slice(0, m), profondeur + 1); await traiter(lot.slice(m), profondeur + 1);
      return;
    }
    const vus = new Set();
    for (const l of lignes) {
      const p = lot[l.n - 1]; if (!p || vus.has(l.n)) continue; vus.add(l.n);
      if (l.horsSujet) { horsSujet += 1; continue; }
      if (!citationPrésente(l.citation, p.texte)) { écartées.push({ cle: p.cle, nœudId: p.nœudId, titreNœud: p.titreNœud, rang: p.rang, page: p.page, citation: l.citation }); continue; }
      const cats = l.catégories.map((c) => noms.find((x) => clé(x.nom) === clé(c) || clé(c).startsWith(clé(x.nom)))?.nom || "Autres (hors liste)");
      // La citation choisie par l'IA doit montrer le mot cherché ; sinon on joint l'extrait du passage centré sur ce mot (mot pour mot).
      const sansMot = p.mot && !sansAccents(l.citation).includes(sansAccents(p.mot));
      items.push({ cle: p.cle, nœudId: p.nœudId, titreNœud: p.titreNœud, rang: p.rang, page: p.page, ordre: p.ordre, catégories: [...new Set(cats)], nature: l.nature, citation: l.citation.trim(), voix: l.voix, ...(sansMot && p.extrait ? { contexte: p.extrait, mot: p.mot } : {}) });
    }
    lot.forEach((p, i) => { if (!vus.has(i + 1)) nonTraités.push(p.cle); });
  };

  for (const lot of lots) {
    await traiter(lot);
    faits += 1; onProgression?.({ lot: faits, lots: lots.length });
  }
  return { items, horsSujet, écartées, nonTraités: [...new Set(nonTraités)], erreurs };
}

/** Résultat brut → relevé affichable : par catégorie (dans l'ordre demandé), par ordre du livre. */
export function synthétiser({ catégories, items, candidats, horsSujet, écartées, nonTraités, erreurs }) {
  const noms = catégories.length ? catégories.map((c) => c.nom) : ["Passages pertinents"];
  const présentes = new Set(items.flatMap((i) => i.catégories));
  const ordreNoms = [...noms, ...(présentes.has("Autres (hors liste)") ? ["Autres (hors liste)"] : [])];
  const parCatégorie = ordreNoms.map((nom) => {
    const liste = items.filter((i) => i.catégories.includes(nom)).sort((a, b) => a.ordre - b.ordre);
    const compte = (f) => liste.reduce((o, i) => { const k = f(i); o[k] = (o[k] || 0) + 1; return o; }, {});
    return { nom, description: catégories.find((c) => c.nom === nom)?.description || "", n: liste.length, passages: new Set(liste.map((i) => i.cle)).size, parNature: compte((i) => i.nature), parVoix: compte((i) => (i.voix === "AUTEUR" ? "AUTEUR" : "AUTRE VOIX")), items: liste };
  });
  return { parCatégorie, lus: candidats, pertinents: new Set(items.map((i) => i.cle)).size, horsSujet, écartées: écartées.length, nonTraités: nonTraités.length, erreurs };
}

/** Relevé → Markdown (copie, téléchargement). */
export function versMarkdown({ titreProjet = "", question, termes, relevé, date = new Date() }) {
  const L = [];
  L.push(`# Relevé — ${titreProjet || "livre"}`);
  L.push(`*${date.toLocaleDateString("fr-BE")} — Question : ${question}*`);
  L.push(`*Mots cherchés : ${termes}. Passages repérés : ${relevé.lus}, retenus : ${relevé.pertinents}, hors sujet : ${relevé.horsSujet}. Citations écartées car introuvables dans le texte : ${relevé.écartées}. Passages non traités : ${relevé.nonTraités}.*`);
  L.push("*Chaque citation a été vérifiée mot pour mot dans le texte. Le classement est une lecture de l'IA : à contrôler.*\n");
  for (const c of relevé.parCatégorie) {
    L.push(`\n## ${c.nom} — ${c.n} citation${c.n > 1 ? "s" : ""}`);
    if (c.description) L.push(`*${c.description}*`);
    for (const i of c.items) L.push(`- **${i.titreNœud}**, page ≈ ${i.page}, § ${i.rang}${i.voix !== "AUTEUR" ? ` — *${i.voix}*` : ""} (${i.nature.toLowerCase()}) : « ${i.citation} »${i.contexte ? `\n  - mot « ${i.mot} » dans le passage : ${i.contexte}` : ""}`);
  }
  return L.join("\n");
}

// ─── 7. Lecture d'analyse (05/12/2026) : répondre à la question à partir des citations VÉRIFIÉES ─────────────────────
// Le relevé classe et vérifie ; cette seconde étape LIT ces citations (et elles seules) pour répondre à la question posée :
// rattachement à des courants théoriques, contradictions, et distinction entre intention explicite / position présente dans le texte /
// interprétation du lecteur. L'IA ne peut citer qu'un numéro [Cn] : le CODE réaffiche la citation exacte et son repère. Le niveau
// « explicite » est rétrogradé par le code si la citation n'est ni NOMMÉE ni dans la voix de l'auteur·ice.

export const MAX_CITATIONS_ANALYSE = 260;

/** Citations uniques du relevé, dans l'ordre du livre, numérotées 1… → [{ n, … }] */
export function citationsDuRelevé(relevé) {
  const vus = new Map();
  for (const c of relevé?.parCatégorie || []) {
    for (const i of c.items || []) {
      const k = `${i.cle}|${i.citation}`;
      if (!vus.has(k)) vus.set(k, { ...i, catégories: [...(i.catégories || [])] });
    }
  }
  return [...vus.values()].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0)).map((i, k) => ({ ...i, n: k + 1 }));
}

export function devisAnalyse(liste) {
  const car = liste.reduce((s, i) => s + i.citation.length + 120, 0);
  const entrée = Math.round(car / CARACTERES_PAR_TOKEN) + 1100;
  const sortie = Math.min(6500, 1500 + liste.length * 45);
  const tokens = entrée + sortie;
  return { citations: liste.length, tokens, analyses: Math.round((tokens / TOKENS_PAR_ANALYSE) * 10) / 10, tropLong: liste.length > MAX_CITATIONS_ANALYSE };
}

export const blocCitations = (liste) => liste.map((i) => `[C${i.n}] ${i.titreNœud}, page ≈ ${i.page}, § ${i.rang} | classé : ${i.catégories.join(" ; ")} | ${i.nature} | voix : ${i.voix} | « ${i.citation} »`).join("\n");

export function construireConsigneAnalyse(question) {
  return [
    "Tu es un·e relecteur·ice critique. On te donne des CITATIONS EXACTES d'un livre, déjà relevées et vérifiées, chacune avec un numéro [Cn], son repère, sa nature (NOMMÉ = l'auteur·ice emploie le mot ; DÉDUIT = déduit d'une scène) et sa voix (AUTEUR, ou une autre voix : préface, citation d'un tiers, témoignage, personnage).",
    `QUESTION DE L'AUTEUR·ICE (à traiter en entier, ses consignes comptent) :\n${question}`,
    "Tu réponds UNIQUEMENT à partir de ces citations. Tu n'as pas lu le reste du livre : ne prétends pas le contraire, ne cite rien d'autre, n'invente aucune citation, aucune page. Pour référer à un passage, écris seulement son numéro, par exemple [C12] : le texte exact sera réaffiché par le logiciel.",
    "Réponds avec ces sections, dans cet ordre, chacune introduite par sa ligne d'en-tête exacte :",
    "[[PASSAGES]] — UNE ligne par citation utile à la question (pas obligatoirement toutes) : [Cn] | NIVEAU | AXE | COURANTS | SENS | commentaire en une phrase",
    "  NIVEAU : EXPLICITE (l'auteur·ice le dit elle-même, en son nom) ; PRÉSENT (la position est objectivement dans le texte, sans que l'auteur·ice la déclare comme telle) ; INTERPRÉTATION (c'est TA lecture théorique, qui va au-delà de ce que dit le texte).",
    "  AXE : l'axe de la question concerné (reprends ses libellés), ou « autre ».  COURANTS : les courants ou cadres théoriques auxquels cette proposition peut être rattachée, séparés par « ; », ou AUCUN.  SENS : SOUTIENT, CONTESTE ou NUANCE la qualification ou la thèse que pose la question.",
    "[[COURANTS]] — UNE ligne par courant théorique pertinent : Nom du courant | rattachements : C1, C4 | tensions : C7 | commentaire (ce qui s'y rattache, ce qui y résiste). « rattachements » et « tensions » ne contiennent que des numéros de citations.",
    "[[CONTRADICTIONS]] — UNE ligne par tension réelle, entre deux passages ou entre un passage et un courant : [Cn] [Cm] | explication. Aucune ligne si tu n'en vois pas.",
    "[[SYNTHESE]] — une réponse développée à la question, en paragraphes, qui distingue systématiquement ce que l'auteur·ice déclare, ce que le texte présente, et ta lecture. Chaque affirmation s'appuie sur des numéros [Cn]. Ne présuppose pas la qualification posée par la question : examine-la, argumente pour et contre.",
    "[[LIMITES]] — ce que ces citations ne permettent PAS de conclure (passages non relevés, voix des tiers, citations déduites…), en quelques lignes.",
    "Règles de fond : une citation dont la voix n'est pas l'auteur·ice (préface, tiers, témoignage, personnage) ne prouve pas la position de l'auteur·ice. Ne range pas un passage dans un courant si le texte ne le justifie pas : dis AUCUN. Ne psychologise pas l'auteur·ice. Les courants théoriques sont des grilles de lecture : présente tes rattachements comme tels, avec nuance, et mentionne que plusieurs lectures sont possibles quand c'est le cas.",
    "Le livre peut évoquer des violences, y compris sexuelles : traite-les avec sobriété.",
  ].join("\n");
}

const numéros = (s, max) => [...new Set([...String(s || "").matchAll(/C?(\d{1,4})/gi)].map((m) => parseInt(m[1], 10)).filter((n) => n >= 1 && n <= max))];

/** Réponse de l'IA → structure. Les numéros inconnus sont ignorés ; EXPLICITE est rétrogradé sans citation NOMMÉE de la voix de l'auteur·ice. */
export function analyserAnalyse(texte, liste) {
  const max = liste.length;
  const par = new Map(liste.map((i) => [i.n, i]));
  const sections = {};
  let courante = null;
  for (const ligne of String(texte || "").split("\n")) {
    const h = ligne.match(/^\s*(?:#+\s*)?\[\[\s*([A-ZÉÈ]+)\s*\]\]\s*(?:[—:-]\s*)?(.*)$/i);
    if (h) { courante = h[1].toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); sections[courante] = sections[courante] || []; if (h[2].trim()) sections[courante].push(h[2]); continue; }
    if (courante) sections[courante].push(ligne);
  }
  const lignes = (k) => (sections[k] || []).map((l) => l.trim()).filter(Boolean);
  let rétrogradés = 0;
  const passages = [];
  for (const l of lignes("PASSAGES")) {
    const m = l.replace(/^[-•*]\s*/, "").match(/^\[?C(\d{1,4})\]?\s*\|(.*)$/i);
    if (!m) continue;
    const n = parseInt(m[1], 10); const cit = par.get(n); if (!cit) continue;
    const p = m[2].split("|").map((x) => x.trim());
    if (p.length < 4) continue;
    let niveau = /^expl/i.test(p[0]) ? "EXPLICITE" : /^interp/i.test(p[0]) ? "INTERPRÉTATION" : "PRÉSENT";
    if (niveau === "EXPLICITE" && !(cit.nature === "NOMMÉ" && cit.voix === "AUTEUR")) { niveau = "PRÉSENT"; rétrogradés += 1; }
    const sens = /^sout/i.test(p[3]) ? "SOUTIENT" : /^cont/i.test(p[3]) ? "CONTESTE" : "NUANCE";
    const courants = /^aucun/i.test(p[2]) ? [] : p[2].split(/\s*;\s*/).filter(Boolean);
    passages.push({ n, niveau, axe: p[1], courants, sens, note: p.slice(4).join(" | ") });
  }
  const courants = [];
  for (const l of lignes("COURANTS")) {
    const p = l.replace(/^[-•*]\s*/, "").split("|").map((x) => x.trim());
    if (p.length < 2) continue;
    const trouve = (re) => { const x = p.find((q) => re.test(q)); return x ? numéros(x.replace(re, ""), max) : []; };
    courants.push({ nom: p[0], rattachements: trouve(/^rattachements?\s*:/i), tensions: trouve(/^tensions?\s*:/i), note: p.filter((q, k) => k > 0 && !/^(rattachements?|tensions?)\s*:/i.test(q)).join(" | ") });
  }
  const contradictions = [];
  for (const l of lignes("CONTRADICTIONS")) {
    const [a, ...r] = l.replace(/^[-•*]\s*/, "").split("|");
    const ns = numéros(a, max); if (!ns.length) continue;
    contradictions.push({ ns, note: r.join("|").trim() });
  }
  const synthèse = (sections.SYNTHESE || []).join("\n").trim();
  const limites = (sections.LIMITES || []).join("\n").trim();
  return { passages, courants, contradictions, synthèse, limites, rétrogradés };
}

/** @param appel (système, utilisateur, maxTokens, signal) → { texte, tronque } */
export async function lancerAnalyse({ question, relevé, appel, signal, detecterRefus = () => false }) {
  const liste = citationsDuRelevé(relevé);
  if (!liste.length) throw new Error("Le relevé ne contient aucune citation à analyser.");
  if (liste.length > MAX_CITATIONS_ANALYSE) throw new Error(`Trop de citations (${liste.length}) pour une seule lecture : resserrez les mots à chercher (maximum ${MAX_CITATIONS_ANALYSE}).`);
  const r = await appel(construireConsigneAnalyse(question), blocCitations(liste), 7000, signal);
  if (detecterRefus(r.texte)) throw new Error("L'IA a décliné de traiter cette analyse.");
  const a = analyserAnalyse(r.texte, liste);
  if (!a.synthèse && !a.passages.length) throw new Error("La réponse de l'IA n'a pas pu être lue : relancez l'analyse.");
  return { ...a, tronquée: !!r.tronque, citations: liste.length, date: new Date().toISOString() };
}

/** Texte contenant des [Cn] → le même texte avec le repère (Titre, page ≈ p, § r) ; sert au Markdown. */
export function développerRefs(texte, liste) {
  const par = new Map(liste.map((i) => [i.n, i]));
  return String(texte || "").replace(/\[?\bC(\d{1,4})\b\]?/g, (tout, n) => { const c = par.get(parseInt(n, 10)); return c ? `(${c.titreNœud}, page ≈ ${c.page}, § ${c.rang})` : tout; });
}

export function analyseVersMarkdown(analyse, liste) {
  const par = new Map(liste.map((i) => [i.n, i]));
  const L = ["\n\n# Lecture d'analyse", "*Lecture faite à partir des seules citations du relevé (vérifiées mot pour mot). Les rattachements théoriques sont des lectures, pas des faits.*"];
  if (analyse.synthèse) L.push("\n## Réponse à la question", développerRefs(analyse.synthèse, liste));
  const nom = { EXPLICITE: "Intention explicite (dite par l'auteur·ice)", PRÉSENT: "Position présente dans le texte", INTERPRÉTATION: "Interprétation du lecteur" };
  for (const niv of ["EXPLICITE", "PRÉSENT", "INTERPRÉTATION"]) {
    const l = analyse.passages.filter((p) => p.niveau === niv);
    if (!l.length) continue;
    L.push(`\n## ${nom[niv]} — ${l.length}`);
    for (const p of l) { const c = par.get(p.n); L.push(`- **${p.axe}** — ${p.sens.toLowerCase()}${p.courants.length ? ` — courants : ${p.courants.join(", ")}` : ""} — ${c.titreNœud}, page ≈ ${c.page}, § ${c.rang}${c.voix !== "AUTEUR" ? ` (voix : ${c.voix})` : ""} : « ${c.citation} »${p.note ? `\n  - ${p.note}` : ""}`); }
  }
  if (analyse.courants.length) {
    L.push("\n## Courants théoriques");
    for (const c of analyse.courants) L.push(`- **${c.nom}** — ${c.note}${c.rattachements.length ? `\n  - rattachements : ${c.rattachements.map((n) => { const x = par.get(n); return `${x.titreNœud} p. ≈ ${x.page} § ${x.rang}`; }).join(" ; ")}` : ""}${c.tensions.length ? `\n  - tensions : ${c.tensions.map((n) => { const x = par.get(n); return `${x.titreNœud} p. ≈ ${x.page} § ${x.rang}`; }).join(" ; ")}` : ""}`);
  }
  if (analyse.contradictions.length) { L.push("\n## Contradictions et tensions"); for (const c of analyse.contradictions) L.push(`- ${c.ns.map((n) => { const x = par.get(n); return `« ${x.citation} » (${x.titreNœud}, § ${x.rang})`; }).join(" ↔ ")} : ${c.note}`); }
  if (analyse.limites) L.push("\n## Limites", analyse.limites);
  if (analyse.tronquée) L.push("\n*La réponse de l'IA a été coupée : relancez l'analyse.*");
  return L.join("\n");
}
