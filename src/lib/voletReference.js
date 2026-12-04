/**
 * Pont entre le volet « Texte de référence » (VolumeReference.jsx) et le Co-pilote (CopiloteIA.jsx) — 04/12/2026.
 * Le volet y déclare le chapitre qu'il affiche (avec une fonction qui relit son texte ANNOTÉ au moment voulu) ;
 * le Co-pilote le lit à l'envoi d'une question, sans que l'auteur·ice ait à chercher ni à joindre le chapitre.
 * Aucune donnée n'est copiée ici : seulement une référence vers la fonction de lecture.
 */
let courant = null;
const ecouteurs = new Set();

export function declarerReference(ref) { courant = ref; ecouteurs.forEach((f) => f()); }
export function effacerReference(id) { if (courant && (!id || courant.id === id)) { courant = null; ecouteurs.forEach((f) => f()); } }
export function lireReference() { return courant; }
export function abonnerReference(f) { ecouteurs.add(f); return () => ecouteurs.delete(f); }
