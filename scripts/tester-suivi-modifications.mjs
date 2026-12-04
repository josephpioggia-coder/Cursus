// Test du moteur de suivi des modifications (volet de référence). Lancer : node scripts/tester-suivi-modifications.mjs
import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Node as PMNode } from "@tiptap/pm/model";
import { Transform } from "@tiptap/pm/transform";
import { Ajout, Suppression, calculerDocumentSuivi, listerModifications, texteFinal } from "../src/lib/suiviModifications.js";

const ext = [StarterKit, Ajout, Suppression];
const schema = getSchema(ext);
// Mini-lecteur : <p>…</p> avec <span data-suivi="ajout|suppression">…</span> (pas besoin d'un DOM).
const doc = (html) => {
  const paras = [...html.matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]);
  const contenu = paras.map((p) => {
    const noeuds = []; let reste = p;
    while (reste) {
      const m = reste.match(/^<span data-suivi="(ajout|suppression)">(.*?)<\/span>/);
      if (m) { noeuds.push({ type: "text", text: m[2], marks: [{ type: m[1] }] }); reste = reste.slice(m[0].length); }
      else { const i = reste.indexOf("<span"); const t = i === -1 ? reste : reste.slice(0, i); if (t) noeuds.push({ type: "text", text: t }); reste = i === -1 ? "" : reste.slice(i); }
    }
    return { type: "paragraph", content: noeuds };
  });
  return PMNode.fromJSON(schema, { type: "doc", content: contenu });
};
const rendu = (d) => { let s = ""; d.descendants((n) => { if (n.isText) { const m = n.marks.map((x) => x.type.name)[0]; s += m === "ajout" ? `[+${n.text}+]` : m === "suppression" ? `[-${n.text}-]` : n.text; } else if (n.isBlock && s && !s.endsWith("|")) s += "|"; return true; }); return s; };
let echecs = 0;
const verifie = (nom, ok, detail = "") => { console.log(ok ? "ok  " : "ECHEC", nom, ok ? "" : detail); if (!ok) echecs++; };

// Simule une frappe : remplace [de, a) du doc par du texte (comme le ferait l'éditeur), puis calcule le doc suivi.
const frappe = (d, de, a, texte, touche = "") => { const t = new Transform(d); if (texte) t.replaceWith(de, a, schema.text(texte)); else t.delete(de, a); return calculerDocumentSuivi(d, t.doc, touche); };

let d = doc("<p>Bonjour le monde</p>");
// positions : paragraphe commence à 1 ; « Bonjour » = 1..8, espace 8..9, « le » 9..11
let r = frappe(d, 8, 8, "X");
verifie("insertion simple", rendu(r.doc) === "Bonjour[+X+] le monde", rendu(r.doc));
r = frappe(d, 9, 11, "");
verifie("suppression marquée, pas effacée", rendu(r.doc) === "Bonjour [-le-] monde", rendu(r.doc));
verifie("curseur retour arrière avant le barré", r.curseur === 9, r.curseur);
r = frappe(d, 9, 11, "", "Delete");
verifie("curseur Suppr après le barré", r.curseur === 11, r.curseur);
r = frappe(d, 9, 11, "un");
verifie("remplacement = barré puis ajout", rendu(r.doc) === "Bonjour [-le-][+un+] monde", rendu(r.doc));
// supprimer ce qu'on a ajouté l'efface pour de vrai
const d2 = r.doc; // Bonjour [-le-][+un+] monde
r = frappe(d2, 11, 13, "");
verifie("effacer son propre ajout", rendu(r.doc) === "Bonjour [-le-] monde", rendu(r.doc));
// supprimer un texte déjà barré : rien ne change
r = frappe(d2, 9, 11, "");
verifie("déjà barré : inchangé", r === null || rendu(r.doc) === rendu(d2), r && rendu(r.doc));
// fusion de paragraphes : annulée
const d3 = doc("<p>Un</p><p>Deux</p>");
{ const t = new Transform(d3); t.join(4); const rr = calculerDocumentSuivi(d3, t.doc); verifie("fusion de paragraphes annulée", rendu(rr.doc) === rendu(d3), rendu(rr.doc)); }
// coupe sur plusieurs paragraphes
{ const t = new Transform(d3); t.delete(2, 7); const rr = calculerDocumentSuivi(d3, t.doc); verifie("suppression sur deux paragraphes : texte barré, structure gardée", rendu(rr.doc) === "U[-n-]|[-De-]ux", rendu(rr.doc)); }
// listage et texte final
const l = listerModifications(doc('<p>a <span data-suivi="suppression">bb</span><span data-suivi="ajout">cc</span> d</p>'));
verifie("liste des modifications", l.length === 2 && l[0].type === "suppression" && l[1].texte === "cc", JSON.stringify(l));
verifie("texte final", texteFinal(doc('<p>a <span data-suivi="suppression">bb</span><span data-suivi="ajout">cc</span> d</p>')) === "a cc d", texteFinal(doc('<p>a <span data-suivi="suppression">bb</span><span data-suivi="ajout">cc</span> d</p>')));
process.exit(echecs ? 1 : 0);

// Paragraphe vide : le supprimer (Retour arrière au début du suivant) ne doit JAMAIS ajouter une ligne ; il s'efface vraiment.
{ const dv = doc("<p>abc</p><p></p><p>def</p>"); const t = new Transform(dv); t.join(5); const rr = calculerDocumentSuivi(dv, t.doc, "");
  verifie("paragraphe vide supprimé sans ligne ajoutée", rendu(rr.doc) === "abc|def" || rendu(rr.doc) === "|abc|def", rendu(rr.doc)); }
if (echecs) { console.log(echecs + " échec(s)"); process.exit(1); }
