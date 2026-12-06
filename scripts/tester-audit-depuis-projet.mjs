// Test du moteur « audit depuis un livre CursEdit » (src/lib/auditDepuisProjet.js) — lecteur HTML injecté (JSON) : node scripts/tester-audit-depuis-projet.mjs
import { construireAuditDepuisNœuds, nœudsDuCorpsEnOrdre } from "../src/lib/auditDepuisProjet.js";
import assert from "node:assert/strict";

const blocs = (...b) => JSON.stringify(b);
const lire = (t) => (t ? JSON.parse(t) : []);
const T = (texte, images = []) => ({ type: "texte", texte, images });
const L = (n) => `Phrase de test numéro ${n} assez longue pour compter.`;

const nœuds = [
  { id: "p1", parent_id: null, type: "partie", titre: "Première partie", ordre: 0, zone: "corps", texte: "" },
  { id: "c2", parent_id: "p1", type: "chapitre", titre: "Chapitre 2", ordre: 1, zone: "corps", texte: blocs(T(L(5))) },
  { id: "c1", parent_id: "p1", type: "chapitre", titre: "Chapitre 1", ordre: 0, zone: "corps",
    texte: blocs({ type: "image", texte: "", images: ["https://x/a.png"] }, T(L(1)), { type: "titre", texte: "Sous-titre", images: [] }, T(L(2)), T("court")) },
  { id: "s1", parent_id: "c1", type: "scene", titre: "Scène A", ordre: 0, zone: "corps", texte: blocs(T(L(3), ["https://x/b.png"])) },
  { id: "s2", parent_id: "c1", type: "scene", titre: "Scène vide", ordre: 1, zone: "corps", texte: "" },
  { id: "n1", parent_id: "c1", type: "scene", titre: "Note de cadrage", ordre: 2, zone: "methodo", texte: blocs(T(L(9))) },
  { id: "r1", parent_id: null, type: "chapitre", titre: "Réserve", ordre: 5, zone: "reserve", texte: blocs(T(L(9))) },
  { id: "c3", parent_id: "p1", type: "chapitre", titre: "Chapitre sans texte", ordre: 2, zone: "corps", texte: "" },
];

assert.deepEqual(nœudsDuCorpsEnOrdre(nœuds).map((n) => n.id), ["p1", "c1", "s1", "s2", "c2", "c3"]);
const r = construireAuditDepuisNœuds(nœuds, { lire });
assert.equal(r.unités.length, 4);                                   // L1, « Sous-titre\nL2 », L3 (scène), L5 ; « court » écarté
assert.equal(r.unités[0], L(1));
assert.equal(r.unités[1], `Sous-titre\n${L(2)}`);
assert.deepEqual(r.images[0], ["https://x/a.png"]);                 // image seule reportée sur l'unité suivante
assert.deepEqual(r.images[2], ["https://x/b.png"]);
assert.equal(r.images.length, r.unités.length);
assert.equal(r.chapitres.length, 2);                                // la partie sans texte n'ouvre pas d'entrée gardée ; la scène est dans le chapitre 1
assert.deepEqual(r.chapitres.map((c) => [c.titre, c.indexPremièreUnité, c.nombreUnités]), [["Chapitre 1", 0, 3], ["Chapitre 2", 3, 1]]);
assert.ok(r.chapitres[0].mots > 0);
assert.deepEqual(r.nœudsSansTexte, ["Scène vide", "Chapitre sans texte"]);
assert.equal(r.nombreImages, 2);
// le total des unités des chapitres couvre toutes les unités
assert.equal(r.chapitres.reduce((a, c) => a + c.nombreUnités, 0), r.unités.length);
// livre vide / sans corps
assert.equal(construireAuditDepuisNœuds([], { lire }).unités.length, 0);
// parent inconnu → racine
assert.equal(construireAuditDepuisNœuds([{ id: "z", parent_id: "absent", type: "chapitre", titre: "Z", ordre: 0, texte: blocs(T(L(1))) }], { lire }).unités.length, 1);
console.log("OK — audit depuis un livre : ordre, scènes, titres internes, images, zones exclues");
