/**
 * « Texte de référence » (04/12/2026, demande de Joseph) : un second volet, à côté du texte en cours de travail,
 * qui montre un AUTRE chapitre (ex. le chapitre 1 où l'on cite Descartes, à côté du chapitre sur le doute cartésien)
 * et qu'on peut MODIFIER « comme dans Word » : ce qu'on ajoute apparaît en rouge souligné, ce qu'on supprime reste
 * visible en rouge barré, et le tout est enregistré tel quel.
 *
 * Ce volet travaille sur une COPIE ANNOTÉE du chapitre : le vrai chapitre n'est JAMAIS modifié d'ici. Pour qu'une
 * modification soit retenue, on la refait ensuite dans le chapitre lui-même, ouvert à sa place dans l'éditeur
 * (c'est ce que Joseph a demandé). Moteur du suivi : src/lib/suiviModifications.js.
 *
 * Enregistrement : copie locale (localStorage, immédiate) + table `revisions_reference` (migration
 * 2026-12-04-revisions-reference.sql, à exécuter par Joseph ; sans elle le volet marche sur l'appareil seulement).
 * Limite connue : le volet ne connaît pas les notes de bas de page, tabulations et sauts de page de l'éditeur
 * principal — ils n'apparaissent pas dans la copie (c'est une aide à la lecture et à la réécriture, pas un export).
 */
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import TextAlign from "@tiptap/extension-text-align";
import { aplatirPlan } from "../lib/planDuLivre.js";
import { PoliceEtTaille, Indice, Exposant } from "../lib/miseEnFormeEditeur.js";
import {
  Ajout, Suppression, SuiviModifications, COULEUR_SUIVI, cleSuivi,
  listerModifications, resoudreModifications, texteFinal, texteAnnote,
} from "../lib/suiviModifications.js";
import { revisionsReferenceAPI } from "../lib/api.js";
import { declarerReference, effacerReference } from "../lib/voletReference.js";
import { journaliserErreur } from "../lib/journalErreurs.js";

const cleLocale = (id) => `cursus-ref-v1:${id}`;
const cleChoix = (projetId) => `cursus-ref-choix:${projetId}`;

function lireLocal(id) {
  try { const brut = localStorage.getItem(cleLocale(id)); return brut ? JSON.parse(brut) : null; } catch { return null; }
}
function ecrireLocal(id, objet) {
  try { localStorage.setItem(cleLocale(id), JSON.stringify(objet)); return true; } catch { return false; }
}

const CSS = `
.volet-ref .ProseMirror { outline: none; min-height: 100%; padding: 14px 18px 60px; font-size: 15px; line-height: 1.65; color: #222; }
.volet-ref .ProseMirror p { margin: 0 0 0.8em; }
.volet-ref .ProseMirror h1, .volet-ref .ProseMirror h2, .volet-ref .ProseMirror h3 { line-height: 1.3; margin: 1em 0 0.5em; }
.volet-ref .ProseMirror img { max-width: 100%; height: auto; }
.volet-ref .ProseMirror blockquote { border-left: 3px solid #ddd; margin: 0 0 0.8em; padding-left: 12px; color: #555; }
.volet-ref .ProseMirror span[data-suivi="ajout"] { color: ${COULEUR_SUIVI}; text-decoration: underline; }
.volet-ref .ProseMirror span[data-suivi="suppression"] { color: ${COULEUR_SUIVI}; text-decoration: line-through; }
`;

/** L'éditeur du volet, monté une fois par chapitre (clé = id du chapitre) avec son contenu de départ. */
// Retire toute trace de suivi (rouge, barré) d'un HTML : un chapitre ne doit jamais repartir avec des annotations.
const sansSuivi = (h) => String(h || "").replace(/<span[^>]*data-suivi="suppression"[^>]*>[\s\S]*?<\/span>/g, "").replace(/<span[^>]*data-suivi="ajout"[^>]*>([\s\S]*?)<\/span>/g, "$1");

function EditeurReference({ titre, nœudId, projetId, htmlDepart, baseHtml, couleur, perime, onRepartir, avertissement }) {
  const [suivi, setSuivi] = useState(true);
  const [mods, setMods] = useState([]);
  const [etat, setEtat] = useState("ok");        // ok | local | enregistrement | echec
  const [copié, setCopié] = useState(false);
  const minuteur = useRef(null);
  const dernierHtml = useRef(htmlDepart);
  const enAttente = useRef(false);   // une frappe n'est pas encore enregistrée
  const baseRef = useRef(baseHtml);

  const enregistrer = useCallback(async (html) => {
    const t = Date.now();
    const ecritLocal = ecrireLocal(nœudId, { html, base: baseRef.current, t });
    setEtat("enregistrement");
    try {
      const { error } = await revisionsReferenceAPI.enregistrer(projetId, nœudId, html, baseRef.current);
      if (error) {
        setEtat(ecritLocal ? "local" : "echec");
        journaliserErreur("VolumeReference:enregistrer", error.message || JSON.stringify(error), nœudId);
      } else setEtat("ok");
    } catch (e) {
      setEtat(ecritLocal ? "local" : "echec");
    }
  }, [nœudId, projetId]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: { depth: 100 }, heading: { levels: [1, 2, 3, 4, 5, 6] } }),
      Underline, TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }), TextStyle, Color, PoliceEtTaille, Indice, Exposant,
      Ajout, Suppression, SuiviModifications,
    ],
    content: htmlDepart || "<p></p>",
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      dernierHtml.current = html;
      setMods(listerModifications(ed.state.doc));
      setEtat("enregistrement");
      enAttente.current = true;
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => { enAttente.current = false; enregistrer(html); }, 1200);
    },
  });

  useEffect(() => { if (editor) setMods(listerModifications(editor.state.doc)); }, [editor]);
  useEffect(() => { if (editor) editor.storage.suivi.actif = suivi; }, [editor, suivi]);
  // Le Co-pilote peut lire ce volet (texte annoté) sans que l'auteur·ice joigne le chapitre à la main.
  useEffect(() => {
    if (!editor) return undefined;
    declarerReference({ id: nœudId, titre, editor, lire: () => ({ texte: texteAnnote(editor.state.doc), annote: listerModifications(editor.state.doc).length > 0 }) });
    return () => effacerReference(nœudId);
  }, [editor, nœudId, titre]);
  // Dernier enregistrement à la fermeture / au changement de chapitre.
  useEffect(() => () => {
    clearTimeout(minuteur.current);
    if (enAttente.current) { enAttente.current = false; enregistrer(dernierHtml.current); }
  }, [enregistrer]);

  const nbAjouts = mods.filter((m) => m.type === "ajout").length;
  const nbSupp = mods.filter((m) => m.type === "suppression").length;

  const aller = (sens) => {
    if (!editor || !mods.length) return;
    const pos = editor.state.selection.from;
    let cible;
    if (sens > 0) cible = mods.find((m) => m.de > pos) || mods[0];
    else cible = [...mods].reverse().find((m) => m.a < pos) || mods[mods.length - 1];
    editor.chain().setTextSelection({ from: cible.de, to: cible.a }).scrollIntoView().run();
  };
  const modCourante = () => {
    if (!editor) return null;
    const { from, to } = editor.state.selection;
    return mods.find((m) => from >= m.de && to <= m.a) || mods.find((m) => m.de < to && m.a > from) || null;
  };
  const résoudre = (accepter, tout) => {
    if (!editor) return;
    if (tout) {
      if (mods.length > 1 && !window.confirm(accepter
        ? "Accepter TOUTES les modifications de ce volet ? Les ajouts deviennent du texte normal, les suppressions disparaissent. Le vrai chapitre n'est pas touché."
        : "Rejeter TOUTES les modifications de ce volet ? Il revient au texte du chapitre. Le vrai chapitre n'est pas touché.")) return;
      editor.view.dispatch(resoudreModifications(editor.state, accepter));
    } else {
      const m = modCourante();
      if (!m) return;
      editor.view.dispatch(resoudreModifications(editor.state, accepter, m.de, m.a));
    }
  };
  // Retire les paragraphes vides (hérités d'anciennes frappes) : suppression RÉELLE, hors suivi. Ctrl+Z l'annule.
  const retirerLignesVides = () => {
    if (!editor) return;
    const vides = [];
    editor.state.doc.forEach((n, pos) => {
      if (n.type.name === "paragraph" && n.textContent.trim() === "" && !n.content.content.some((c) => !c.isText)) vides.push([pos, pos + n.nodeSize]);
    });
    if (!vides.length) { window.alert("Aucune ligne vide dans ce volet."); return; }
    if (vides.length >= editor.state.doc.childCount) vides.pop();
    const tr = editor.state.tr;
    for (const [a, b] of vides.reverse()) tr.delete(a, b);
    tr.setMeta(cleSuivi, true);
    editor.view.dispatch(tr);
  };
  // Supprime pour de bon le paragraphe sous le curseur (hors suivi) : sans cela une ligne entière « supprimée » reste en rouge et ne disparaît jamais.
  const supprimerLigne = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const doc = editor.state.doc;
    const blocs = [];
    doc.forEach((n, pos) => { if (pos < to || pos === 0 && from === 0) { if (pos + n.nodeSize > from) blocs.push([pos, pos + n.nodeSize]); } });
    if (!blocs.length) return;
    const tr = editor.state.tr;
    if (blocs.length >= doc.childCount) {
      // Tout le volet visé : on le vide (un paragraphe vide reste, un document ne peut pas être sans bloc).
      tr.delete(0, doc.content.size);
    } else {
      for (const [a, b] of [...blocs].reverse()) tr.delete(a, b);
    }
    tr.setMeta(cleSuivi, true);
    editor.view.dispatch(tr);
    editor.commands.focus();
  };
  const repartirIci = () => {
    if (!window.confirm("Repartir du texte actuel du chapitre ? Toutes les annotations de ce volet seront perdues (le chapitre lui-même n'est pas touché).")) return;
    clearTimeout(minuteur.current); enAttente.current = false; onRepartir();
  };
  const copierFinal = async () => {
    if (!editor) return;
    try { await navigator.clipboard.writeText(texteFinal(editor.state.doc)); setCopié(true); setTimeout(() => setCopié(false), 2000); } catch { /* ignoré */ }
  };

  const bouton = (actif = true) => ({
    fontSize: 12, padding: "4px 8px", borderRadius: 6, fontFamily: "inherit", cursor: actif ? "pointer" : "default",
    border: "0.5px solid #ccc", background: "#fff", color: actif ? "#333" : "#aaa", opacity: actif ? 1 : 0.6, whiteSpace: "nowrap",
  });
  const mCourante = modCourante();

  return (
    <>
      <div style={{ padding: "6px 10px", borderBottom: "0.5px solid #e5e5e5", background: "#fff", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", flexShrink: 0 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, cursor: "pointer", color: suivi ? COULEUR_SUIVI : "#666", fontWeight: suivi ? 600 : 400 }} title="Activé : ce que vous ajoutez ou supprimez est marqué en rouge, rien n'est effacé. Désactivé : le texte de la copie est modifié sans trace.">
          <input type="checkbox" checked={suivi} onChange={(e) => setSuivi(e.target.checked)} /> Suivi
        </label>
        <span style={{ width: 1, height: 16, background: "#ddd" }} />
        <button style={bouton(mods.length > 0)} disabled={!mods.length} onClick={() => aller(-1)} title="Modification précédente">◀</button>
        <button style={bouton(mods.length > 0)} disabled={!mods.length} onClick={() => aller(1)} title="Modification suivante">▶</button>
        <button style={bouton(!!mCourante)} disabled={!mCourante} onClick={() => résoudre(true, false)} title="Garder cette modification (dans la copie)">✔ Accepter</button>
        <button style={bouton(!!mCourante)} disabled={!mCourante} onClick={() => résoudre(false, false)} title="Annuler cette modification (dans la copie)">✖ Rejeter</button>
        <button style={bouton(mods.length > 0)} disabled={!mods.length} onClick={() => résoudre(true, true)}>Tout accepter</button>
        <button style={bouton(mods.length > 0)} disabled={!mods.length} onClick={() => résoudre(false, true)}>Tout rejeter</button>
        <button style={bouton()} onClick={supprimerLigne} title="Supprime pour de bon le paragraphe où se trouve le curseur (sans le marquer en rouge ; Ctrl+Z annule)">🗑 Supprimer la ligne</button>
        <button style={bouton()} onClick={retirerLignesVides} title="Supprime les lignes vides de ce volet (sans les marquer en rouge)">🧹 Lignes vides</button>
        <button style={bouton()} onClick={repartirIci} title="Efface les annotations et recharge le texte actuel du chapitre">↺ Repartir du texte</button>
        <button style={bouton()} onClick={copierFinal} title="Copie le texte tel qu'il serait si toutes les modifications étaient acceptées">{copié ? "Copié !" : "📋 Copier la version corrigée"}</button>
      </div>
      <div style={{ padding: "4px 12px", fontSize: 11, color: "#666", background: "#fafafa", borderBottom: "0.5px solid #eee", flexShrink: 0, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span>
          {mods.length ? <><b style={{ color: COULEUR_SUIVI }}>{nbAjouts}</b> ajout{nbAjouts > 1 ? "s" : ""} · <b style={{ color: COULEUR_SUIVI }}>{nbSupp}</b> suppression{nbSupp > 1 ? "s" : ""}</> : "Aucune modification pour l'instant"}
        </span>
        <span title={etat === "local" ? "La table n'existe pas encore sur le compte : la copie est gardée sur cet appareil." : ""}>
          {etat === "enregistrement" ? "Enregistrement…" : etat === "local" ? "Enregistré sur cet appareil seulement" : etat === "echec" ? "⚠ NON enregistré" : "Enregistré"}
        </span>
      </div>
      {perime && (
        <div style={{ padding: "8px 12px", background: "#FFF4E0", borderBottom: "0.5px solid #f0d9a8", fontSize: 12, color: "#7a4b00", flexShrink: 0 }}>
          Ce chapitre a été modifié depuis la création de cette copie annotée : vos annotations portent sur l'ancienne version.{" "}
          <button style={{ ...bouton(), marginLeft: 4 }} onClick={() => { if (window.confirm("Repartir du texte actuel du chapitre ? Les annotations de ce volet seront perdues (le chapitre lui-même n'est pas touché).")) { clearTimeout(minuteur.current); enAttente.current = false; onRepartir(); } }}>Repartir du texte actuel</button>
        </div>
      )}
      {avertissement && <div style={{ padding: "8px 12px", background: "#f5f5f5", fontSize: 12, color: "#666", flexShrink: 0 }}>{avertissement}</div>}
      <div className="volet-ref" style={{ flex: 1, minHeight: 0, overflowY: "auto", background: "#fff" }}>
        <EditorContent editor={editor} style={{ minHeight: "100%" }} />
      </div>
    </>
  );
}

/** Volet complet : choix du chapitre, chargement de la copie annotée, éditeur. */
export default function VolumeReference({ structureProjet, nœudActifId, projetId, couleur = "#1D9E75", onFermer, largeur, onAjouterTexte }) {
  const chapitres = useMemo(() => aplatirPlan(structureProjet).filter((c) => c.id !== nœudActifId), [structureProjet, nœudActifId]);
  const [choixId, setChoixId] = useState(() => {
    try { return localStorage.getItem(cleChoix(projetId)) || ""; } catch { return ""; }
  });
  const choisi = chapitres.find((c) => c.id === choixId) || null;
  // « Ajouter un texte » : titre + texte collé, placé après l'élément choisi dans la liste des parties / chapitres / scènes.
  const tousLesNoeuds = useMemo(() => aplatirPlan(structureProjet), [structureProjet]);
  const [ajout, setAjout] = useState(null); // null | { titre, texte, apres, occupe, erreur }
  const ouvrirAjout = () => setAjout({ titre: "", texte: "", apres: tousLesNoeuds.length ? tousLesNoeuds[tousLesNoeuds.length - 1].id : "", occupe: false, erreur: "" });
  const validerAjout = async () => {
    if (!ajout.titre.trim()) { setAjout({ ...ajout, erreur: "Donnez un titre." }); return; }
    if (!ajout.texte.trim()) { setAjout({ ...ajout, erreur: "Collez ou tapez le texte." }); return; }
    setAjout({ ...ajout, occupe: true, erreur: "" });
    const r = await onAjouterTexte({ titre: ajout.titre, texte: ajout.texte, aprèsId: ajout.apres || null });
    if (r?.error) { setAjout((a) => ({ ...a, occupe: false, erreur: "Impossible d'ajouter : " + (r.error.message || "erreur") })); return; }
    if (r?.data?.id) choisir(r.data.id);
    setAjout(null);
  };
  const [charge, setCharge] = useState(null);   // { id, html, base } une fois la copie lue
  const [version, setVersion] = useState(0);    // incrémenté pour relire (après « Repartir »)

  const choisir = (id) => {
    setChoixId(id);
    try { localStorage.setItem(cleChoix(projetId), id); } catch { /* ignoré */ }
  };

  const texteChapitre = choisi?.texte || "";
  useEffect(() => {
    if (!choisi) { setCharge(null); return; }
    let annulé = false;
    (async () => {
      const local = lireLocal(choisi.id);
      let distant = null;
      try { const { data } = await revisionsReferenceAPI.lire(choisi.id); distant = data; } catch { /* table absente : copie locale seule */ }
      if (annulé) return;
      const dDistant = distant ? { html: distant.html, base: distant.base_html, t: new Date(distant.mis_a_jour).getTime() || 0 } : null;
      const copie = [local, dDistant].filter(Boolean).sort((a, b) => (b.t || 0) - (a.t || 0))[0] || null;
      if (copie && copie.html) setCharge({ id: choisi.id, html: copie.html, base: copie.base });
      else setCharge({ id: choisi.id, html: sansSuivi(texteChapitre), base: texteChapitre });
    })();
    return () => { annulé = true; };
    // Le texte du chapitre ne relance PAS le chargement (sinon chaque frappe dans l'éditeur principal rechargerait le volet) :
    // seule la sélection d'un autre chapitre ou « Repartir » le fait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choisi?.id, version]);

  // Le chapitre a changé depuis la copie annotée ? (comparé en direct, sans recharger l'éditeur)
  const perimeEnDirect = !!(charge && charge.id === choisi?.id && charge.base !== texteChapitre && charge.html !== charge.base);

  const repartir = async () => {
    if (!choisi) return;
    try { localStorage.removeItem(cleLocale(choisi.id)); } catch { /* ignoré */ }
    try { await revisionsReferenceAPI.supprimer(choisi.id); } catch { /* ignoré */ }
    setCharge(null);
    setVersion((v) => v + 1);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0, overflow: "hidden", background: "#fff", flex: 1, width: largeur }}>
      <style>{CSS}</style>
      <div style={{ padding: "8px 10px", borderBottom: "0.5px solid #e5e5e5", background: "#fafafa", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: couleur, whiteSpace: "nowrap" }}>📑 Texte de référence</span>
        <select value={choisi?.id || ""} onChange={(e) => choisir(e.target.value)} aria-label="Chapitre à afficher dans le volet de référence"
          style={{ flex: 1, minWidth: 0, fontSize: 12, padding: "4px 6px", borderRadius: 6, border: "0.5px solid #ccc", fontFamily: "inherit" }}>
          <option value="">— Choisir un chapitre —</option>
          {chapitres.map((c) => <option key={c.id} value={c.id}>{"  ".repeat(c.niveau)}{c.titre || "(sans titre)"}</option>)}
        </select>
        {onAjouterTexte && <button onClick={ouvrirAjout} title="Ajouter un texte au livre (titre + texte, à l'endroit de votre choix)" style={{ fontSize: 12, padding: "4px 8px", borderRadius: 6, border: "0.5px solid #ccc", background: "#fff", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>＋ Ajouter un texte</button>}
        <button onClick={onFermer} aria-label="Fermer le volet de référence" title="Fermer (les annotations restent enregistrées)"
          style={{ border: "none", background: "none", fontSize: 16, cursor: "pointer", color: "#666" }}>✕</button>
      </div>
      {ajout ? (
        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", minHeight: 0 }}>
          <b style={{ fontSize: 13 }}>Ajouter un texte au livre</b>
          <input value={ajout.titre} onChange={(e) => setAjout({ ...ajout, titre: e.target.value })} placeholder="Titre" aria-label="Titre du texte"
            style={{ fontSize: 14, padding: "6px 8px", borderRadius: 6, border: "0.5px solid #ccc", fontFamily: "inherit" }} />
          <textarea value={ajout.texte} onChange={(e) => setAjout({ ...ajout, texte: e.target.value })} placeholder="Collez ou tapez le texte ici (une ligne vide = nouveau paragraphe)" aria-label="Texte à ajouter" rows={10}
            style={{ fontSize: 14, padding: "6px 8px", borderRadius: 6, border: "0.5px solid #ccc", fontFamily: "inherit", resize: "vertical" }} />
          <label style={{ fontSize: 12, color: "#555" }}>Placer juste après :
            <select value={ajout.apres} onChange={(e) => setAjout({ ...ajout, apres: e.target.value })} style={{ display: "block", width: "100%", marginTop: 3, fontSize: 13, padding: "5px 6px", borderRadius: 6, border: "0.5px solid #ccc", fontFamily: "inherit" }}>
              <option value="">— À la fin du livre (nouvelle partie) —</option>
              {tousLesNoeuds.map((c) => <option key={c.id} value={c.id}>{"  ".repeat(c.niveau)}{c.titre || "(sans titre)"}</option>)}
            </select>
          </label>
          <div style={{ fontSize: 11, color: "#777" }}>Le texte devient un nouvel élément du livre, au même niveau que celui choisi.</div>
          {ajout.erreur && <div style={{ fontSize: 12, color: "#b3261e" }}>{ajout.erreur}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={validerAjout} disabled={ajout.occupe} style={{ padding: "6px 12px", borderRadius: 6, border: "none", background: couleur, color: "#fff", cursor: "pointer", fontFamily: "inherit" }}>{ajout.occupe ? "Ajout…" : "Ajouter au livre"}</button>
            <button onClick={() => setAjout(null)} disabled={ajout.occupe} style={{ padding: "6px 12px", borderRadius: 6, border: "0.5px solid #ccc", background: "#fff", cursor: "pointer", fontFamily: "inherit" }}>Annuler</button>
          </div>
        </div>
      ) : !choisi ? (
        <div style={{ padding: 18, fontSize: 13, color: "#666", lineHeight: 1.6 }}>
          Choisissez un chapitre à afficher à côté de celui que vous écrivez.
          <br /><br />
          Vous pouvez y <b>ajouter</b> (rouge, souligné) et y <b>supprimer</b> (rouge, barré) comme avec le suivi des modifications de Word.
          Le chapitre lui-même n'est <b>pas</b> modifié : pour retenir un changement, refaites-le dans le chapitre ouvert à sa place.
        </div>
      ) : !charge || charge.id !== choisi.id ? (
        <div style={{ padding: 18, fontSize: 13, color: "#666" }}>Chargement…</div>
      ) : (
        <EditeurReference key={`${choisi.id}-${version}`} titre={choisi.titre || "chapitre"} nœudId={choisi.id} projetId={projetId} htmlDepart={charge.html} baseHtml={charge.base}
          couleur={couleur} perime={perimeEnDirect} onRepartir={repartir}
          avertissement={!texteChapitre.trim() ? "Ce chapitre n'a pas encore de texte chargé : ouvrez-le une fois dans l'éditeur, puis revenez ici." : null} />
      )}
    </div>
  );
}
