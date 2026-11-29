/**
 * CURSUS — Rechercher / remplacer (28/10/2026). Panneau flottant, non bloquant : le texte reste visible et modifiable.
 * Deux portées : ce chapitre (surlignage dans l'éditeur, une occurrence après l'autre) et tout le livre (liste par chapitre ;
 * remplacement avec instantané de chaque chapitre modifié dans l'historique AVANT l'écriture). Voir rechercheTexte.js / rechercheEditeur.js.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { chercherDansHtml, chercherDansTitre, remplacerDansHtml, remplacerTout, jetonsNonPris, contientJeton } from "../lib/rechercheTexte.js";
import { FILTRES_FORMAT, FORMATS_REMPLACEMENT, formatsRempActifs, filtresActifs, etatRecherche, occurrencesDansDoc, majRecherche, allerA, remplacerUne, remplacerToutes, ciblesDe, atteindreCible, placerAuCaractere } from "../lib/rechercheEditeur.js";

const champ = { width: "100%", boxSizing: "border-box", border: "0.5px solid #bbb", borderRadius: 7, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: "#1a1a1a" };
const bouton = (actif = false) => ({ fontSize: 12, border: "0.5px solid #ccc", background: actif ? "#EEEDFE" : "#fff", color: actif ? "#534AB7" : "#333", borderRadius: 6, padding: "4px 8px", cursor: "pointer", fontFamily: "inherit" });
// Caractères spéciaux (menu « Spécial », comme dans Word) : [code, libellé]
const SPECIAUX_RECHERCHE = [["^s", "Espace insécable"], ["^t", "Tabulation"], ["^l", "Saut de ligne"], ["^w", "Espace blanc (un ou plusieurs)"], ["^?", "Un caractère quelconque"], ["^#", "Un chiffre"], ["^$", "Une lettre"], ["^f", "Note de bas de page"], ["^g", "Image"], ["^^", "Un accent circonflexe « ^ »"]];
const SPECIAUX_REMPLACEMENT = [["^s", "Espace insécable"], ["^t", "Tabulation"], ["^l", "Saut de ligne"], ["^&", "Le texte trouvé"], ["^^", "Un accent circonflexe « ^ »"]];
const compterMots = (html) => (html || "").replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;

/** Requêtes à essayer pour une saisie qui ressemble à un extrait de relevé : telle quelle, son premier morceau (avant « […] », sans « » de bord), ses 8 puis 5 premiers mots. */
function candidatsDeRequete(requete) {
  const premier = requete.split(/\[\s*(?:…|\.\.\.)\s*\]/)[0].replace(/^[\s«»"“”]+|[\s«»"“”]+$/g, "");
  const mots = premier.split(/\s+/).filter(Boolean);
  return [requete, premier, mots.slice(0, 8).join(" "), mots.slice(0, 5).join(" ")].filter((c, k, a) => c && a.indexOf(c) === k);
}

export default function RechercheRemplacement({ editor, couleur = "#7F77DD", lectureSeule = false, mobile = false, requeteInitiale = "", porteeInitiale = "chapitre", demande = 0, souple = null, onAtteindreLigne, ligneDePos, nbLignes = 0, noeudId, noeuds = [], onOuvrirNoeud, onEcrireNoeud, onRenommerNoeud, sauvegarderAvant, onFermer }) {
  const [requete, setRequete] = useState(requeteInitiale);
  // Panneau déjà ouvert et nouvelle demande venue d'ailleurs (« voir dans le texte » d'un relevé « Interroger le livre ») : la requête suit.
  useEffect(() => { if (requeteInitiale) setRequete(requeteInitiale); }, [requeteInitiale]);
  const [remplacement, setRemplacement] = useState("");
  const [casse, setCasse] = useState(false);
  const [motEntier, setMotEntier] = useState(false);
  const [debutMot, setDebutMot] = useState(false);
  const [finMot, setFinMot] = useState(false);
  const [accents, setAccents] = useState(false);
  const [portee, setPortee] = useState(porteeInitiale);
  useEffect(() => { if (demande) { setPortee(porteeInitiale); if (souple !== null) { setIgnorerPonct(!!souple); setIgnorerEsp(!!souple); } } }, [demande]); // eslint-disable-line react-hooks/exhaustive-deps
  // « Atteindre » (Ctrl+G)
  const [cible, setCible] = useState("titre"); // titre | intertitre | ligne | paragraphe | page | note | image
  const [saisieCible, setSaisieCible] = useState("");
  const [choixNoeud, setChoixNoeud] = useState("");
  const [choixIntertitre, setChoixIntertitre] = useState("0");
  const enAttente = useRef(null); // { id, car } : page estimée dans un AUTRE chapitre, appliquée dès qu'il est ouvert
  const [horsCorps, setHorsCorps] = useState(false);
  const [vue, setVue] = useState("resultats"); // volet du livre : titres | pages | resultats
  const [plan, setPlan] = useState([]); // tous les chapitres/parties, avec page estimée et nombre de résultats
  const [livre, setLivre] = useState(null); // résultats de la recherche dans tout le livre
  const [confirmer, setConfirmer] = useState(false);
  const [message, setMessage] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [annulable, setAnnulable] = useState(false); // dernier « Tout remplacer » du chapitre, annulable depuis le panneau (Ctrl+Z reste dans le champ de saisie)
  const [, setTic] = useState(0);
  const champRef = useRef(null);
  const remplRef = useRef(null);
  const [plus, setPlus] = useState(false); // « Plus >> » : caractères spéciaux
  const [menuSpecial, setMenuSpecial] = useState(false);
  const dernierChamp = useRef("rech"); // champ qui avait le focus en dernier : "rech" | "rempl"
  const insererSpecial = (code) => {
    const rempl = dernierChamp.current === "rempl";
    const el = rempl ? remplRef.current : champRef.current;
    const valeur = rempl ? remplacement : requete;
    const a = el?.selectionStart ?? valeur.length, b = el?.selectionEnd ?? valeur.length;
    const neuf = valeur.slice(0, a) + code + valeur.slice(b);
    (rempl ? setRemplacement : setRequete)(neuf);
    setMenuSpecial(false);
    setTimeout(() => { el?.focus(); el?.setSelectionRange(a + code.length, a + code.length); }, 0);
  };
  const [ignorerPonct, setIgnorerPonct] = useState(false);
  const [ignorerEsp, setIgnorerEsp] = useState(false);
  const [format, setFormat] = useState({}); // filtres de mise en forme (gras, italique…) — ce chapitre seulement
  const nFiltres = filtresActifs({ format }).length;
  const optionsBase = useMemo(() => ({ casse, motEntier, debutMot, finMot, accents, ignorerPonct, ignorerEsp, format }), [casse, motEntier, debutMot, finMot, accents, ignorerPonct, ignorerEsp, format]);
  // Correspondance souple AUTOMATIQUE (29/11/2026) : si la recherche exacte ne trouve rien dans ce chapitre mais que, ponctuation et espaces ignorés, elle trouve,
  // on la fait ainsi (texte dicté : « qu' il », « ... » / « … », guillemets droits ou courbes). Annoncée à côté du compteur ; le chapitre seulement (pas « Tout le livre » à la demande).
  const [auto, setAuto] = useState(null); // { q, souple } : requête RÉELLEMENT cherchée (extrait de relevé raccourci) et correspondance souple, ou null = requête telle que saisie
  const autoSouple = !!auto?.souple;
  const requeteEff = auto?.q ?? requete;
  const options = useMemo(() => (autoSouple ? { ...optionsBase, ignorerPonct: true, ignorerEsp: true } : optionsBase), [autoSouple, optionsBase]);
  const [formatRemp, setFormatRemp] = useState({}); // mise en forme du remplacement : clé → true (appliquer) | false (retirer)
  const nRemp = formatsRempActifs(formatRemp).length;
  const peutRemplacer = !!requete || nRemp > 0; // sans texte cherché, il faut au moins une mise en forme à appliquer / retirer
  const cycleRemp = (k) => setFormatRemp((f) => { const v = f[k]; const suite = FORMATS_REMPLACEMENT[k][2] ? (v === true ? false : v === false ? undefined : true) : (v === false ? undefined : false); return { ...f, [k]: suite }; }); // pas de texte cherché : on repère les passages mis en forme, sans remplacement possible

  useEffect(() => { champRef.current?.focus(); champRef.current?.select(); }, []);
  useEffect(() => {
    if (!enAttente.current || enAttente.current.id !== noeudId || !editor) return undefined;
    const car = enAttente.current.car; enAttente.current = null;
    const t = setTimeout(() => placerAuCaractere(editor, car), 350); // laisse l'éditeur charger le chapitre
    return () => clearTimeout(t);
  }, [noeudId, editor]);
  useEffect(() => {
    if (!editor) return;
    const f = () => setTic((t) => t + 1);
    editor.on("transaction", f);
    return () => editor.off("transaction", f);
  }, [editor]);
  useEffect(() => {
    if (!editor || editor.isDestroyed || !requete.trim() || contientJeton(requete) || nFiltres) { setAuto((a) => (a === null ? a : null)); return; }
    try {
      const doc = editor.state.doc, souples = { ...optionsBase, ignorerPonct: true, ignorerEsp: true };
      const candidats = candidatsDeRequete(requete);
      let choix = null;
      for (const c of candidats) {
        if (occurrencesDansDoc(doc, c, optionsBase).length) { choix = { q: c, souple: false }; break; }
        if (occurrencesDansDoc(doc, c, souples).length) { choix = { q: c, souple: true }; break; }
      }
      // Rien : on garde la requête saisie (« Aucun résultat »). Avec un résultat exact sur la requête saisie, rien à changer.
      const neuf = !choix || (choix.q === requete && !choix.souple) ? null : choix;
      // Même valeur = même état : sinon un nouvel objet à chaque rendu relancerait cet effet sans fin (« Maximum update depth exceeded »).
      setAuto((ancien) => ((ancien?.q ?? null) === (neuf?.q ?? null) && !!ancien?.souple === !!neuf?.souple ? ancien : neuf));
    } catch { setAuto((a) => (a === null ? a : null)); }
  }); // à chaque rendu : le chapitre peut changer sous la requête (le calcul est borné à ce chapitre)
  // Surlignage : suit la requête et les options ; effacé à la fermeture.
  useEffect(() => { if (editor) majRecherche(editor, requeteEff, options, 0); setLivre(null); setConfirmer(false); setAnnulable(false); }, [editor, requeteEff, options]);
  useEffect(() => () => { try { if (editor && !editor.isDestroyed) majRecherche(editor, "", {}); } catch { /* éditeur déjà fermé */ } }, [editor]);

  const e = etatRecherche(editor);
  const total = e?.occurrences.length || 0;
  const courant = e?.courant ?? -1;

  const suivant = () => { setMessage(""); allerA(editor, (courant < 0 ? 0 : courant + 1)); };
  const precedent = () => { setMessage(""); allerA(editor, (courant < 0 ? total - 1 : courant - 1)); };
  const remplacerCourante = () => {
    if (lectureSeule || !total || !peutRemplacer) return;
    const i = courant < 0 ? 0 : courant;
    remplacerUne(editor, i, remplacement, formatRemp);
    setMessage("1 remplacement.");
    setTimeout(() => allerA(editor, i), 0); // l'occurrence suivante prend la place de l'index courant
  };
  const toutRemplacerChapitre = () => {
    if (lectureSeule || !total || !peutRemplacer) return;
    const n = remplacerToutes(editor, remplacement, formatRemp);
    setMessage(`${n} remplacement${n > 1 ? "s" : ""} dans ce chapitre.`);
    setAnnulable(true);
  };
  const annulerRemplacement = () => { editor?.commands.undo(); setAnnulable(false); setMessage("Remplacement annulé."); };

  const aller = () => {
    setMessage("");
    if (cible === "titre") {
      const n = noeuds.find((x) => x.id === choixNoeud); if (!n) { setMessage("⚠ Choisissez un chapitre ou une partie."); return; }
      if (n.id !== noeudId) onOuvrirNoeud?.(n.id);
      setMessage(`« ${n.titre || "(sans titre)"} » ouvert.`); return;
    }
    if (cible === "ligne") { const r = onAtteindreLigne?.(saisieCible) || { ok: false, message: "Indisponible." }; setMessage((r.ok ? "" : "⚠ ") + r.message); return; }
    if (cible === "intertitre") { const r = atteindreCible(editor, "intertitre", "", Number(choixIntertitre)); setMessage((r.ok ? "" : "⚠ ") + r.message); return; }
    if (cible === "page") {
      const n = parseInt(String(saisieCible).replace(/\D/g, ""), 10);
      if (!Number.isFinite(n) || n < 1) { setMessage("⚠ Indiquez un numéro de page."); return; }
      let cumul = 0;
      const tousLesNoeuds = listeNoeuds().length ? listeNoeuds() : [{ id: noeudId, titre: "ce chapitre", texte: "" }]; // sans livre (ou chapitre isolé) : le chapitre ouvert
      for (const x of tousLesNoeuds) {
        const html = x.id === noeudId && editor ? editor.getHTML() : x.texte;
        const long = (html || "").replace(/<[^>]+>/g, "").length;
        if (n * 1800 > cumul && (n - 1) * 1800 < cumul + long) {
          const car = Math.max(0, (n - 1) * 1800 - cumul);
          if (x.id === noeudId && editor) placerAuCaractere(editor, car);
          else { enAttente.current = { id: x.id, car }; onOuvrirNoeud?.(x.id); }
          setMessage(`Page ${n} estimée : « ${x.titre || "(sans titre)"} » (≈ 1 800 caractères par page, sans pagination réelle).`); return;
        }
        cumul += long;
      }
      const nb = Math.max(1, Math.ceil(cumul / 1800)); setMessage(`⚠ Le livre compte environ ${nb} page${nb > 1 ? "s" : ""} (estimation).`); return;
    }
    const r = atteindreCible(editor, cible, saisieCible); setMessage((r.ok ? "" : "⚠ ") + r.message);
  };

  const listeNoeuds = () => noeuds.filter((n) => horsCorps || n.zone === "corps");
  const [livreAuto, setLivreAuto] = useState(null); // { q, souple } : « Tout le livre » a dû assouplir la requête (rien d'exact) ; « Tout remplacer dans le livre » est alors désactivé
  const chercherLivre = () => {
    setMessage("");
    // Pages ESTIMÉES (Cursus n'a pas de pagination réelle) : ~1 800 caractères par page, chapitres mis bout à bout.
    const calcul = (q, opts) => {
      let cumul = 0;
      return listeNoeuds().map((n) => {
        const html = n.id === noeudId && editor ? editor.getHTML() : n.texte;
        const t = nFiltres ? { n: 0, extrait: null } : chercherDansTitre(n.titre, q, opts);
        const longueur = (html || "").replace(/<[^>]+>/g, "").length;
        const debut = Math.floor(cumul / 1800) + 1;
        cumul += longueur;
        const fin = Math.max(debut, Math.ceil(cumul / 1800));
        return { id: n.id, titre: n.titre, profondeur: n.profondeur || 0, debut, fin, ...chercherDansHtml(html, q, opts), nTitre: t.n, extraitTitre: t.extrait };
      });
    };
    const trouve = (t) => t.some((r) => r.n + r.nTitre > 0);
    let tous = calcul(requete, options), auto = null;
    // Rien d'exact : même assouplissement automatique que « Ce chapitre » (ponctuation et espaces ignorés, premier morceau d'un extrait de relevé).
    if (!trouve(tous) && requete.trim() && !contientJeton(requete) && !nFiltres) {
      const souples = { ...options, ignorerPonct: true, ignorerEsp: true };
      for (const c of candidatsDeRequete(requete)) {
        if (c !== requete) { const t = calcul(c, options); if (trouve(t)) { tous = t; auto = { q: c, souple: false }; break; } }
        const t2 = calcul(c, souples); if (trouve(t2)) { tous = t2; auto = { q: c, souple: true }; break; }
      }
    }
    setLivreAuto(auto);
    setPlan(tous);
    const res = tous.filter((r) => r.n + r.nTitre > 0);
    setLivre(res); setConfirmer(false);
  };
  // Titre d'un chapitre / d'une partie : renommé par l'application (aucun historique des titres : la confirmation montre « avant → après »).
  const nouveauTitre = (titre) => remplacerTout(titre || "", requete, remplacement, options).texte;
  const changerTitre = async (r) => {
    const apres = nouveauTitre(r.titre).trim();
    if (!apres) throw new Error("le titre deviendrait vide : non modifié");
    const res = await onRenommerNoeud?.(r.id, apres);
    if (res?.error) throw new Error(res.error.message);
  };
  const toutRemplacerLivre = async () => {
    if (lectureSeule || !livre?.length) return;
    if (livreAuto) { setMessage("⚠ Ces résultats viennent d'une correspondance assouplie : « Tout remplacer dans le livre » est désactivé. Tapez le texte exact (ou cochez vous-même les options « Ignorer… ») pour remplacer."); return; }
    setOccupe(true); setMessage("");
    let n = 0, nTitres = 0, aLaMain = 0; const echecs = []; const modifies = new Set();
    const libelle = `Avant remplacement « ${requete.slice(0, 30)} » → « ${remplacement.slice(0, 30)} »`;
    for (const r of livre) {
      try {
        if (r.id === noeudId && editor) {
          await sauvegarderAvant?.(libelle);
          const k = remplacerToutes(editor, remplacement);
          if (k) { n += k; modifies.add(r.id); }
          if (r.nTitre) { await changerTitre(r); n += r.nTitre; nTitres += r.nTitre; modifies.add(r.id); }
          continue;
        }
        const source = noeuds.find((x) => x.id === r.id);
        const res = remplacerDansHtml(source?.texte || "", requete, remplacement, options);
        aLaMain += res.aLaMain;
        if (!res.n) { if (r.nTitre) { await changerTitre(r); n += r.nTitre; nTitres += r.nTitre; modifies.add(r.id); } continue; }
        const apercu = `${libelle} — ${(source.titre || "").slice(0, 40)}`;
        const { error: errV } = await supabase.from("versions_noeuds").insert({ noeud_id: r.id, contenu: source.texte, mots: compterMots(source.texte), apercu });
        if (errV) throw new Error("instantané impossible : " + errV.message);
        const ecr = await onEcrireNoeud?.(r.id, res.html);
        if (ecr?.error) throw new Error(ecr.error.message);
        n += res.n; modifies.add(r.id);
        if (r.nTitre) { await changerTitre(r); n += r.nTitre; nTitres += r.nTitre; }
      } catch (err) { echecs.push(`${r.titre || "(sans titre)"} : ${err.message}`); }
    }
    setOccupe(false); setConfirmer(false); setLivre(null);
    const chapitres = modifies.size;
    setMessage(`${n} remplacement${n > 1 ? "s" : ""} dans ${chapitres} chapitre${chapitres > 1 ? "s" : ""}${nTitres ? ` (dont ${nTitres} dans des titres)` : ""}.` + (aLaMain ? ` ${aLaMain} occurrence${aLaMain > 1 ? "s" : ""} à cheval sur une mise en forme : à faire à la main.` : "") + (echecs.length ? ` ⚠ Non modifié : ${echecs.join(" ; ")}` : ""));
  };

  const totalLivre = livre?.reduce((s, r) => s + r.n + r.nTitre, 0) || 0;
  const titresModifies = livre?.filter((r) => r.nTitre) || [];
  const touche = (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); onFermer?.(); }
    else if (ev.key === "Enter" && ev.target === champRef.current) { ev.preventDefault(); if (portee === "livre") chercherLivre(); else (ev.shiftKey ? precedent() : suivant()); }
    else if (ev.key === "Enter") { ev.preventDefault(); remplacerCourante(); }
  };

  return (
    <div role="dialog" aria-label="Rechercher et remplacer" onKeyDown={touche} data-pointeur-ignore
      style={{ position: "fixed", zIndex: 70, background: "#fff", color: "#1a1a1a", border: "0.5px solid #ccc", borderRadius: 12, boxShadow: "0 8px 30px rgba(0,0,0,.18)", padding: 12, display: "flex", flexDirection: "column", gap: 8, fontSize: 13,
        ...(mobile ? { left: 8, right: 8, bottom: 8, maxHeight: "60vh", overflowY: "auto" } : { top: 120, right: 24, width: 380, maxHeight: "70vh", overflowY: "auto" }) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <strong style={{ fontSize: 13, whiteSpace: "nowrap" }}>🔎 Rechercher / remplacer</strong>
        <span style={{ flex: 1 }} />
        <button type="button" style={bouton(portee === "chapitre")} onClick={() => setPortee("chapitre")}>Ce chapitre</button>
        <button type="button" style={bouton(portee === "livre")} onClick={() => setPortee("livre")}>Tout le livre</button>
        <button type="button" style={bouton(portee === "atteindre")} onClick={() => setPortee("atteindre")} title="Aller à un chapitre, une ligne, un paragraphe, une page, une note, une image (Ctrl+G)">Atteindre</button>
        <button type="button" onClick={onFermer} aria-label="Fermer" style={{ border: "none", background: "none", fontSize: 16, color: "#888", cursor: "pointer" }}>✕</button>
      </div>

      {portee !== "atteindre" && (<>
      <input ref={champRef} value={requete} onFocus={() => { dernierChamp.current = "rech"; }} onChange={(ev) => { setRequete(ev.target.value); setMessage(""); }} placeholder="Rechercher…" aria-label="Rechercher" style={champ} />
      <input ref={remplRef} value={remplacement} onFocus={() => { dernierChamp.current = "rempl"; }} onChange={(ev) => setRemplacement(ev.target.value)} placeholder="Remplacer par…" aria-label="Remplacer par" disabled={lectureSeule} style={champ} />
      {jetonsNonPris(requete).length > 0 && <div role="status" style={{ fontSize: 11.5, color: "#8a5a00", background: "#FFF6E0", borderRadius: 6, padding: "4px 8px" }}>Pas encore pris en charge : {jetonsNonPris(requete).join(", ")}. Ces codes sont cherchés tels quels.</div>}

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" style={bouton(casse)} onClick={() => setCasse(!casse)} title="Majuscules et minuscules comptent">Aa</button>
        <button type="button" style={bouton(motEntier)} onClick={() => setMotEntier(!motEntier)} title="Seulement le mot entier (« chat » ne trouve pas « chaton »)">Mot entier</button>
        <button type="button" style={bouton(accents)} onClick={() => setAccents(!accents)} title="Les accents comptent (« ete » ne trouve plus « été »)">é ≠ e</button>
        <button type="button" style={bouton(plus)} onClick={() => { setPlus(!plus); setMenuSpecial(false); }} title="Caractères spéciaux : espace insécable, tabulation, saut de ligne…" aria-expanded={plus}>Plus {plus ? "<<" : ">>"}</button>
        {portee === "livre" && <button type="button" style={bouton(horsCorps)} onClick={() => setHorsCorps(!horsCorps)} title="Chercher aussi dans la réserve, les notes de cadrage et les brouillons">+ réserve, notes, brouillons</button>}
      </div>

      {plus && (
        <div style={{ position: "relative" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            <button type="button" style={bouton(debutMot)} onClick={() => setDebutMot(!debutMot)} aria-pressed={debutMot} title="Le mot commence par ce texte (« temp » trouve « temps » et « température », pas « longtemps »)">Début de mot</button>
            <button type="button" style={bouton(finMot)} onClick={() => setFinMot(!finMot)} aria-pressed={finMot} title="Le mot finit par ce texte (« temps » trouve « longtemps » et « contretemps », pas « temporel »)">Fin de mot</button>
            <button type="button" style={bouton(ignorerPonct)} onClick={() => setIgnorerPonct(!ignorerPonct)} aria-pressed={ignorerPonct} title="« bonjour » trouve aussi « bon-jour » ; « cest » trouve « c'est »">Ignorer la ponctuation</button>
            <button type="button" style={bouton(ignorerEsp)} onClick={() => setIgnorerEsp(!ignorerEsp)} aria-pressed={ignorerEsp} title="« peutêtre » trouve « peut être » ; « 1000 » trouve « 1 000 »">Ignorer les espaces</button>
          </div>
          <div style={{ fontSize: 11.5, color: "#555", marginBottom: 4 }}>Mise en forme {portee === "livre" ? "(dans le livre : recherche seulement, pas de remplacement)" : "(laisser « Rechercher » vide : tous les passages ainsi mis en forme)"} :</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {Object.entries(FILTRES_FORMAT).map(([k, [lib]]) => (
              <button key={k} type="button" style={bouton(!!format[k])} aria-pressed={!!format[k]} onClick={() => setFormat((f) => ({ ...f, [k]: !f[k] }))}>{lib}</button>
            ))}
            {nFiltres > 0 && <button type="button" style={bouton()} onClick={() => setFormat({})}>Effacer</button>}
          </div>
          <div style={{ fontSize: 11.5, color: "#555", marginBottom: 4 }}>Mise en forme du remplacement (un clic = appliquer <b>+</b>, deux = retirer <b>−</b>, trois = ne rien changer) :</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {Object.entries(FORMATS_REMPLACEMENT).map(([k, [lib, , peut]]) => {
              const v = formatRemp[k];
              return <button key={k} type="button" style={bouton(v === true || v === false)} onClick={() => cycleRemp(k)} title={peut ? undefined : "Peut seulement être retiré"}>{v === true ? "+ " : v === false ? "− " : ""}{lib}</button>;
            })}
            {nRemp > 0 && <button type="button" style={bouton()} onClick={() => setFormatRemp({})}>Effacer</button>}
          </div>
          <button type="button" style={bouton(menuSpecial)} onClick={() => setMenuSpecial(!menuSpecial)} aria-expanded={menuSpecial}>Spécial ▾</button>
          <span style={{ fontSize: 11, color: "#777", marginLeft: 8 }}>s'insère dans le champ où se trouve le curseur ({dernierChamp.current === "rempl" ? "Remplacer par" : "Rechercher"})</span>
          {menuSpecial && (
            <div role="menu" style={{ marginTop: 6, background: "#fff", border: "0.5px solid #ccc", borderRadius: 8, padding: 4 }}>
              {(dernierChamp.current === "rempl" ? SPECIAUX_REMPLACEMENT : SPECIAUX_RECHERCHE).map(([code, lib]) => (
                <button key={code} type="button" role="menuitem" onClick={() => insererSpecial(code)}
                  style={{ display: "flex", justifyContent: "space-between", gap: 14, width: "100%", border: "none", background: "none", textAlign: "left", padding: "5px 8px", fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", color: "#1a1a1a", borderRadius: 5 }}>
                  <span>{lib}</span><code style={{ color: "#666" }}>{code}</code>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      </>)}

      {portee === "atteindre" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label style={{ fontSize: 12, color: "#555" }}>Aller à
            <select value={cible} onChange={(ev) => { setCible(ev.target.value); setMessage(""); setSaisieCible(""); }} style={{ ...champ, marginTop: 4 }} aria-label="Type de destination">
              <option value="titre">Un chapitre ou une partie</option>
              <option value="intertitre">Un intertitre de ce chapitre</option>
              <option value="ligne">Une ligne (numéros de la marge)</option>
              <option value="paragraphe">Un paragraphe</option>
              <option value="page">Une page (estimée)</option>
              <option value="note">Une note de bas de page</option>
              <option value="image">Une image</option>
            </select>
          </label>
          {cible === "titre" && (
            <select value={choixNoeud} onChange={(ev) => setChoixNoeud(ev.target.value)} style={champ} aria-label="Chapitre ou partie">
              <option value="">— choisir —</option>
              {listeNoeuds().map((n) => <option key={n.id} value={n.id}>{"\u00A0\u00A0".repeat(n.profondeur || 0)}{n.titre || "(sans titre)"}</option>)}
            </select>
          )}
          {cible === "intertitre" && (() => {
            const liste = editor ? ciblesDe(editor, "intertitre") : [];
            return liste.length ? (
              <select value={choixIntertitre} onChange={(ev) => setChoixIntertitre(ev.target.value)} style={champ} aria-label="Intertitre">
                {liste.map((c, i) => <option key={i} value={i}>{"\u00A0\u00A0".repeat(Math.max(0, (c.niveau || 1) - 1))}{c.libelle || "(vide)"}</option>)}
              </select>
            ) : <div style={{ fontSize: 12, color: "#777" }}>Aucun intertitre (titre de niveau 1 à 6) dans ce chapitre.</div>;
          })()}
          {!["titre", "intertitre"].includes(cible) && (
            <input value={saisieCible} onChange={(ev) => setSaisieCible(ev.target.value)} onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); aller(); } }} inputMode="text" aria-label="Numéro"
              placeholder={cible === "ligne" ? `Numéro de ligne (1 à ${nbLignes || "…"}) ou +3 / −2` : cible === "page" ? "Numéro de page (estimée)" : "Numéro, ou +1 / −1 depuis le curseur"} style={champ} />
          )}
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" style={{ ...bouton(), background: couleur, color: "#fff" }} onClick={aller}>Atteindre</button>
            {["ligne", "paragraphe", "note", "image"].includes(cible) && <>
              <button type="button" style={bouton()} onClick={() => { setSaisieCible("-1"); setTimeout(() => { const r = cible === "ligne" ? onAtteindreLigne?.("-1") : atteindreCible(editor, cible, "-1"); setMessage(r ? (r.ok ? "" : "⚠ ") + r.message : ""); }, 0); }}>◀ Précédent</button>
              <button type="button" style={bouton()} onClick={() => { setSaisieCible("+1"); setTimeout(() => { const r = cible === "ligne" ? onAtteindreLigne?.("+1") : atteindreCible(editor, cible, "+1"); setMessage(r ? (r.ok ? "" : "⚠ ") + r.message : ""); }, 0); }}>Suivant ▶</button>
            </>}
          </div>
          <div style={{ fontSize: 11, color: "#888", lineHeight: 1.4 }}>Un nombre précédé de + ou − se compte depuis le curseur (« +3 » = trois plus loin). Les pages sont estimées (≈ 1 800 caractères) : Cursus n'a pas de pagination réelle avant l'export.</div>
        </div>
      ) : portee === "chapitre" ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <button type="button" style={bouton()} onClick={precedent} disabled={!total} aria-label="Occurrence précédente">◀</button>
            <button type="button" style={bouton()} onClick={suivant} disabled={!total} aria-label="Occurrence suivante">▶</button>
            <span style={{ fontSize: 12, color: "#555", minWidth: 70 }}>{!requete && !nFiltres ? "" : total ? `${courant + 1} / ${total}` : "Aucun résultat"}</span>
            {(autoSouple || requeteEff !== requete || (ignorerPonct && ignorerEsp)) && total > 0 && <span style={{ fontSize: 11, color: "#7a6a2a" }} title="Boutons « Ignorer la ponctuation » et « Ignorer les espaces » (Plus >>)">{requeteEff !== requete ? "début de l'extrait" : "ponctuation et espaces ignorés"}{requeteEff !== requete && autoSouple ? ", ponctuation et espaces ignorés" : ""}</span>}
            <span style={{ flex: 1 }} />
            <button type="button" style={bouton()} onClick={remplacerCourante} disabled={lectureSeule || !total || !peutRemplacer} title={!peutRemplacer ? "Cochez une mise en forme à appliquer (Plus >>) ou saisissez un texte cherché" : undefined}>Remplacer</button>
            <button type="button" style={{ ...bouton(), background: total && !lectureSeule && peutRemplacer ? couleur : "#eee", color: total && !lectureSeule && peutRemplacer ? "#fff" : "#999" }} onClick={toutRemplacerChapitre} disabled={lectureSeule || !total || !peutRemplacer}>Tout remplacer</button>
          </div>
          {total > 0 && (() => {
            // Liste des résultats (comme le volet de Word) : « 12 / 155 — ligne 48 : …extrait… » ; un clic y va.
            const doc = editor.state.doc, MAX = 300;
            return (
              <div role="list" aria-label="Résultats" style={{ maxHeight: 230, overflowY: "auto", border: "0.5px solid #ddd", borderRadius: 8 }}>
                {e.occurrences.slice(0, MAX).map((o, i) => {
                  const avant = doc.textBetween(Math.max(0, o.from - 40), o.from, " ", " ").replace(/\s+/g, " ");
                  const trouve = o.note ? "Note : " + (doc.nodeAt(o.from)?.attrs.texte || "").slice(0, 60) : doc.textBetween(o.from, Math.min(o.to, o.from + 80), " ", " ");
                  const apres = o.note ? "" : doc.textBetween(o.to, Math.min(doc.content.size, o.to + 40), " ", " ").replace(/\s+/g, " ");
                  const ligne = ligneDePos?.(o.from);
                  const actif = i === courant;
                  return (
                    <button key={i} type="button" role="listitem" ref={actif ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined} onClick={() => { setMessage(""); allerA(editor, i); }}
                      style={{ display: "block", width: "100%", textAlign: "left", border: "none", borderBottom: "0.5px solid #eee", background: actif ? "#EEEDFE" : "#fff", padding: "5px 8px", cursor: "pointer", fontFamily: "inherit", fontSize: 11.5, lineHeight: 1.4, color: "#444" }}>
                      <b style={{ color: "#534AB7" }}>{i + 1} / {total}</b>{ligne ? <span style={{ color: "#888" }}> — ligne {ligne}</span> : null}<br />
                      …{avant}<mark style={{ background: "#FFE98A", color: "inherit" }}>{trouve}</mark>{apres}…
                    </button>
                  );
                })}
                {total > MAX && <div style={{ padding: "5px 8px", fontSize: 11.5, color: "#888" }}>Les {MAX} premiers résultats sont listés ; ◀ ▶ parcourt les {total}.</div>}
              </div>
            );
          })()}
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <button type="button" style={{ ...bouton(), background: requete || nFiltres ? couleur : "#eee", color: requete || nFiltres ? "#fff" : "#999" }} onClick={chercherLivre} disabled={!requete && !nFiltres}>Chercher dans le livre</button>
            <span style={{ fontSize: 12, color: "#555" }}>{livre ? (livre.length ? <b>{totalLivre} résultat{totalLivre > 1 ? "s" : ""} <span style={{ fontWeight: 400 }}>· {livre.length} chapitre{livre.length > 1 ? "s" : ""}</span></b> : "Aucun résultat") : ""}</span>
            {livre?.length > 0 && livreAuto && <span style={{ fontSize: 11, color: "#7a6a2a" }}>{livreAuto.q !== requete ? "début de l'extrait" : ""}{livreAuto.q !== requete && livreAuto.souple ? ", " : ""}{livreAuto.souple ? "ponctuation et espaces ignorés" : ""}</span>}
          </div>
          {livre?.length > 0 && !lectureSeule && !confirmer && !nFiltres && <button type="button" style={bouton()} onClick={() => setConfirmer(true)}>Tout remplacer dans le livre…</button>}
          {confirmer && (
            <div style={{ background: "#FFF6E0", border: "0.5px solid #E8C770", borderRadius: 8, padding: 8, fontSize: 12, lineHeight: 1.5 }}>
              Remplacer <b>{totalLivre}</b> occurrence{totalLivre > 1 ? "s" : ""} de « {requete} » par « {remplacement || "(rien : suppression)"} » dans <b>{livre.length}</b> chapitre{livre.length > 1 ? "s" : ""} ? Chaque chapitre modifié est d'abord enregistré dans son historique (↺ Historique).
              {titresModifies.length > 0 && <div style={{ marginTop: 4 }}><b>Titres modifiés</b> (pas d'historique pour les titres) :{titresModifies.map((r) => <div key={r.id}>« {r.titre} » → « {nouveauTitre(r.titre)} »</div>)}</div>}
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                <button type="button" style={{ ...bouton(), background: couleur, color: "#fff" }} onClick={toutRemplacerLivre} disabled={occupe}>{occupe ? "En cours…" : "Confirmer"}</button>
                <button type="button" style={bouton()} onClick={() => setConfirmer(false)} disabled={occupe}>Annuler</button>
              </div>
            </div>
          )}
          {livre && (
            <div role="tablist" style={{ display: "flex", gap: 14, borderBottom: "0.5px solid #ddd" }}>
              {[["titres", "Titres"], ["pages", "Pages"], ["resultats", "Résultats"]].map(([id, lib]) => (
                <button key={id} type="button" role="tab" aria-selected={vue === id} onClick={() => setVue(id)}
                  style={{ border: "none", background: "none", padding: "4px 0", fontSize: 12.5, fontFamily: "inherit", cursor: "pointer", color: vue === id ? couleur : "#666", borderBottom: vue === id ? `2px solid ${couleur}` : "2px solid transparent", fontWeight: vue === id ? 600 : 400 }}>{lib}</button>
              ))}
            </div>
          )}
          {livre && vue === "titres" && plan.map((r) => (
            <button key={r.id} type="button" onClick={() => { onOuvrirNoeud?.(r.id); setPortee("chapitre"); }}
              style={{ textAlign: "left", border: "none", background: r.id === noeudId ? "#F6F5FF" : "transparent", borderRadius: 6, padding: `4px 6px 4px ${6 + r.profondeur * 14}px`, cursor: "pointer", fontFamily: "inherit", color: r.n + r.nTitre ? "#1a1a1a" : "#999", fontSize: 12.5, display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>{r.titre || "(sans titre)"}</span>
              {r.n + r.nTitre > 0 && <b style={{ color: couleur }}>{r.n + r.nTitre}</b>}
            </button>
          ))}
          {livre && vue === "pages" && (livre.length ? (
            <>
              <div style={{ fontSize: 11, color: "#888" }}>Pages estimées (≈ 1 800 caractères par page) : Cursus n'a pas de pagination réelle avant l'export.</div>
              {livre.map((r) => (
                <button key={r.id} type="button" onClick={() => { onOuvrirNoeud?.(r.id); setPortee("chapitre"); }}
                  style={{ textAlign: "left", border: "0.5px solid #ddd", background: "#fff", borderRadius: 8, padding: "5px 8px", cursor: "pointer", fontFamily: "inherit", color: "#1a1a1a", fontSize: 12.5, display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>Page{r.fin > r.debut ? "s" : ""} {r.fin > r.debut ? `${r.debut}–${r.fin}` : r.debut} · {r.titre || "(sans titre)"}</span>
                  <b style={{ color: couleur }}>{r.n + r.nTitre}</b>
                </button>
              ))}
            </>
          ) : null)}
          {livre && vue === "resultats" && livre.map((r) => (
            <button key={r.id} type="button" onClick={() => { onOuvrirNoeud?.(r.id); setPortee("chapitre"); }} style={{ textAlign: "left", border: "0.5px solid #ddd", background: r.id === noeudId ? "#F6F5FF" : "#fff", borderRadius: 8, padding: "6px 8px", cursor: "pointer", fontFamily: "inherit", color: "#1a1a1a" }}>
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>{r.titre || "(sans titre)"} <span style={{ color: "#888", fontWeight: 400 }}>· {r.n + r.nTitre}</span></div>
              {r.extraitTitre && <div style={{ fontSize: 11.5, color: "#555", lineHeight: 1.4 }}><b>Titre :</b> …{r.extraitTitre.avant}<mark style={{ background: "#FFE98A", color: "inherit" }}>{r.extraitTitre.trouve}</mark>{r.extraitTitre.apres}…</div>}
              {r.extraits.map((x, i) => <div key={i} style={{ fontSize: 11.5, color: "#555", lineHeight: 1.4 }}>{x.note && <b>Note : </b>}…{x.avant}<mark style={{ background: "#FFE98A", color: "inherit" }}>{x.trouve}</mark>{x.apres}…</div>)}
            </button>
          ))}
        </>
      )}
      {annulable && portee === "chapitre" && <button type="button" style={bouton()} onClick={annulerRemplacement}>↩ Annuler ce « Tout remplacer »</button>}
      {message && <div role="status" style={{ fontSize: 12, color: message.includes("⚠") ? "#b3261e" : "#1D6F4F", lineHeight: 1.45 }}>{message}</div>}
    </div>
  );
}
