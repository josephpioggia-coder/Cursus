/**
 * ATELIER D'ÉCRIVAIN — Hook d'authentification
 *
 * Gère la session utilisateur Supabase avec Auth UI intégré.
 * Fournit : user, session, chargement, déconnecter()
 *
 * Utilisation dans App.jsx :
 *   const { user, chargement } = useAuth();
 *   if (chargement) return <Chargement />;
 *   if (!user) return <PageConnexion />;
 */

import { useState, useEffect } from "react";
import { supabase } from "./supabase.js";
import { MentionsLegales, CGV, PolitiqueConfidentialite } from "../components/PagesLegales.jsx";
import { OFFRE_ACTIVE, PLACES_OFFRE } from "../components/Vitrine.jsx";
import ModeEmploi from "../components/ModeEmploi.jsx";
import PlumeAnimee from "../components/PlumeAnimee.jsx";

export function useAuth() {
  const [user, setUser]           = useState(null);
  const [session, setSession]     = useState(null);
  const [chargement, setChargement] = useState(true);
  // Retour d'un lien « mot de passe oublié » (28/11/2026) : Supabase connecte la personne avec une session de récupération ; sans cet
  // indicateur elle entrerait dans l'application SANS avoir choisi de nouveau mot de passe. L'URL (#…type=recovery) est lue d'emblée car
  // l'événement PASSWORD_RECOVERY peut partir avant que l'écouteur ne soit en place.
  const [recuperation, setRecuperation] = useState(() => {
    try { return /(^|[#&])type=recovery(&|$)/.test(window.location.hash || ""); } catch (_e) { return false; }
  });

  useEffect(() => {
    // Récupère la session existante au démarrage
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setChargement(false);
    });

    // Écoute les changements d'état d'authentification
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === "PASSWORD_RECOVERY") setRecuperation(true);
        setSession(session);
        setUser(session?.user ?? null);
        setChargement(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const déconnecter = () => supabase.auth.signOut();

  const finirRecuperation = () => {
    setRecuperation(false);
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (_e) { /* sans conséquence */ }
  };

  return { user, session, chargement, déconnecter, recuperation, finirRecuperation };
}

// ─── Composant : choisir un nouveau mot de passe (après le lien « mot de passe oublié ») ───────────────────────────────

export function NouveauMotDePasse({ email, onTermine, onAnnuler }) {
  const [mdp, setMdp] = useState("");
  const [mdp2, setMdp2] = useState("");
  const [voir, setVoir] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [fait, setFait] = useState(false);

  const enregistrer = async () => {
    if (mdp.length < 8) { setErreur("Le mot de passe doit comporter au moins 8 caractères."); return; }
    if (mdp !== mdp2) { setErreur("Les deux mots de passe ne sont pas identiques."); return; }
    setChargement(true); setErreur(null);
    const { error } = await supabase.auth.updateUser({ password: mdp });
    setChargement(false);
    if (error) {
      const brut = String(error.message || "");
      setErreur(/different from the old password|same.*password/i.test(brut)
        ? "Ce mot de passe est le même que l'ancien : choisissez-en un autre."
        : traduireErreurAuth(brut));
      return;
    }
    setFait(true);
  };

  const champ = { width: "100%", padding: "9px 12px", border: "0.5px solid #ccc", borderRadius: 8, fontSize: 16, color: "#1a1a1a", background: "#fff", fontFamily: "inherit", outline: "none", boxSizing: "border-box" };
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8f8f8", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", padding: 16, boxSizing: "border-box" }}>
      <div style={{ background: "#fff", border: "0.5px solid #e5e5e5", borderRadius: 16, padding: "32px 28px", width: "100%", maxWidth: 380, boxSizing: "border-box" }}>
        <div style={{ fontSize: 20, fontWeight: 500, color: "#7F77DD", marginBottom: 6 }}>Nouveau mot de passe</div>
        {fait ? (
          <>
            <div style={{ background: "#EAF3DE", borderRadius: 7, padding: "10px 12px", fontSize: 13, color: "#3B6D11", margin: "12px 0 16px", lineHeight: 1.5 }}>
              Votre mot de passe est enregistré. Vous êtes connecté·e.
            </div>
            <button onClick={onTermine} style={{ width: "100%", background: "#7F77DD", color: "#fff", border: "none", borderRadius: 8, padding: 10, fontSize: 14, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>Continuer vers Cursus</button>
          </>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ fontSize: 13, color: "#666", lineHeight: 1.5 }}>Choisissez un nouveau mot de passe{email ? <> pour <b>{email}</b></> : null} (8 caractères minimum).</div>
            <div style={{ position: "relative" }}>
              <input type={voir ? "text" : "password"} value={mdp} onChange={(e) => setMdp(e.target.value)} placeholder="Nouveau mot de passe" autoComplete="new-password" autoFocus style={{ ...champ, paddingRight: 38 }} />
              <button type="button" onClick={() => setVoir((v) => !v)} title={voir ? "Masquer" : "Afficher"}
                style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", fontSize: 15, padding: 4, color: "#999", lineHeight: 1 }}>{voir ? "🙈" : "👁"}</button>
            </div>
            <input type={voir ? "text" : "password"} value={mdp2} onChange={(e) => setMdp2(e.target.value)} onKeyDown={(e) => e.key === "Enter" && enregistrer()} placeholder="Répétez le mot de passe" autoComplete="new-password" style={champ} />
            {erreur && <div style={{ background: "#FCEBEB", borderRadius: 7, padding: "8px 12px", fontSize: 12, color: "#A32D2D" }}>{erreur}</div>}
            <button onClick={enregistrer} disabled={chargement || !mdp || !mdp2}
              style={{ background: chargement ? "#AFA9EC" : "#7F77DD", color: "#fff", border: "none", borderRadius: 8, padding: 10, fontSize: 14, fontWeight: 500, cursor: chargement ? "default" : "pointer", fontFamily: "inherit" }}>
              {chargement ? "…" : "Enregistrer le mot de passe"}
            </button>
            <button type="button" onClick={onAnnuler} style={{ background: "none", border: "none", color: "#999", fontSize: 12, cursor: "pointer", textDecoration: "underline", fontFamily: "inherit", padding: 0 }}>Annuler</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Composant : Page de connexion ────────────────────────────────────────────

// Dernier email connu (16/08/2026) — localStorage (pas sessionStorage :
// doit survivre à la fermeture du navigateur/ordinateur), pré-rempli au
// chargement de la page. Un seul champ mémorisé, jamais le mot de passe.
const CLÉ_DERNIER_EMAIL = "cursus_dernier_email";

/** Messages d'erreur de Supabase Auth (en anglais) → français clair, avec la conduite à tenir. Texte inconnu : renvoyé tel quel. */
function traduireErreurAuth(brut) {
  const t = String(brut || "");
  if (/email not confirmed/i.test(t)) return "Cette adresse n'est pas encore confirmée : ouvrez le lien reçu par e-mail à l'inscription, ou utilisez « Renvoyer l'e-mail de confirmation » ci-dessous.";
  if (/invalid login credentials/i.test(t)) return "Adresse ou mot de passe incorrect. (Si vous venez de créer le compte, confirmez d'abord votre adresse par le lien reçu par e-mail.)";
  const attente = t.match(/after (\d+) seconds?/i);
  if (/for security purposes/i.test(t) && attente) return `Pour des raisons de sécurité, patientez ${attente[1]} secondes avant de réessayer.`;
  if (/rate limit|too many requests|over_email_send_rate_limit/i.test(t)) return "Trop de demandes d'e-mail en peu de temps : patientez un moment (parfois une heure) avant de réessayer.";
  if (/user already registered/i.test(t)) return "Cette adresse a déjà un compte : connectez-vous.";
  if (/password should be at least/i.test(t)) return "Le mot de passe est trop court.";
  return t;
}

export function PageConnexion({ onDossier = null, onPartenaires = null } = {}) {
  const [email, setEmail]       = useState(() => {
    try {
      return localStorage.getItem(CLÉ_DERNIER_EMAIL) || "";
    } catch (_e) {
      return "";
    }
  });
  const [motDePasse, setMDP]    = useState("");
  const [voirMotDePasse, setVoirMotDePasse] = useState(false);
  const [mode, setMode]         = useState("connexion"); // connexion | inscription
  const [chargement, setChargement] = useState(false);
  const [message, setMessage]   = useState(null);
  const [erreur, setErreur]     = useState(null);
  // Pages légales (15/09/2026) — accessibles SANS connexion, obligation
  // légale (mentions légales, CGV, confidentialité doivent être
  // consultables par n'importe qui, pas seulement un compte existant).
  // null = formulaire de connexion normal.
  const [pageLégale, setPageLégale] = useState(null);
  // Le lien « Renvoyer l'e-mail de confirmation » n'a de sens que dans deux cas : compte tout juste créé, ou connexion refusée parce que
  // l'adresse n'est pas confirmée (06/11/2026 : affiché en permanence, il invitait à regarder ses e-mails alors que rien n'était à confirmer).
  const [peutRenvoyer, setPeutRenvoyer] = useState(false);

  // Retour d'un lien de confirmation qui a échoué (05/11/2026, cas d'une utilisatrice dont le lien « ne s'ouvrait pas ») : Supabase renvoie vers
  // l'adresse du site avec #error=…&error_code=otp_expired dans l'URL (lien déjà utilisé — certains logiciels de messagerie « ouvrent » le lien
  // avant la personne —, expiré, ou redirection non autorisée). On l'explique au lieu d'afficher une page de connexion muette.
  useEffect(() => {
    try {
      const h = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
      const code = h.get("error_code") || "";
      if (!code && !h.get("error")) return;
      setPeutRenvoyer(true);
      setErreur(code === "otp_expired"
        ? "Le lien reçu par e-mail a expiré ou a déjà été utilisé (il ne sert qu'une fois ; certaines messageries l'« ouvrent » avant vous). Si c'était un lien de confirmation, votre compte est peut-être confirmé : essayez de vous connecter, ou utilisez « Renvoyer l'e-mail de confirmation ». Si c'était un lien de mot de passe, saisissez votre adresse et cliquez de nouveau sur « Mot de passe oublié ? »."
        : (h.get("error_description") || "Le lien de confirmation n'a pas pu être validé.").replace(/\+/g, " "));
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (_e) { /* sans conséquence */ }
  }, []);

  // « Mot de passe oublié » (28/11/2026) : e-mail avec un lien qui ramène ici (redirectTo) ; l'écran NouveauMotDePasse prend alors le relais (App.jsx).
  // Réponse volontairement identique que l'adresse ait un compte ou non (Supabase ne révèle pas quels comptes existent).
  const motDePasseOublie = async () => {
    if (!email) { setErreur("Saisissez d'abord votre adresse e-mail, puis cliquez sur « Mot de passe oublié ? »."); setMessage(null); return; }
    setChargement(true); setErreur(null); setMessage(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) setErreur(traduireErreurAuth(error.message));
    else setMessage("Si cette adresse a un compte, un e-mail vient de lui être envoyé avec un lien pour choisir un nouveau mot de passe. Ouvrez-le dans le navigateur (pas dans l'aperçu de la messagerie) et pensez aux courriers indésirables. Le lien ne sert qu'une fois.");
    setChargement(false);
  };

  const renvoyerConfirmation = async () => {
    if (!email) { setErreur("Saisissez d'abord votre adresse e-mail."); return; }
    setChargement(true); setErreur(null); setMessage(null);
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin } });
    if (error) setErreur(traduireErreurAuth(error.message)); else setMessage("Demande envoyée. Si cette adresse attend encore sa confirmation, un e-mail vient d'être renvoyé : ouvrez son lien dans le navigateur (pas dans l'aperçu de la messagerie). Si rien n'arrive, c'est que l'adresse est déjà confirmée : connectez-vous.");
    setChargement(false);
  };

  const soumettre = async () => {
    if (!email || !motDePasse) return;
    setChargement(true);
    setErreur(null);
    setMessage(null);

    let error;
    if (mode === "connexion") {
      ({ error } = await supabase.auth.signInWithPassword({ email, password: motDePasse }));
    } else {
      // emailRedirectTo : sans lui, le lien de l'e-mail renvoie vers l'« URL du site » réglée dans Supabase (qui peut être une autre adresse).
      let data;
      ({ data, error } = await supabase.auth.signUp({ email, password: motDePasse, options: { emailRedirectTo: window.location.origin } }));
      if (!error) {
        // Adresse DÉJÀ inscrite et confirmée : Supabase ne renvoie aucune erreur (pour ne pas révéler quels comptes existent) mais un utilisateur
        // sans identité, et n'envoie AUCUN e-mail. Dire « Compte créé, vérifiez votre e-mail » serait faux.
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setMode("connexion");
          setMessage("Cette adresse a déjà un compte. Aucun e-mail n'a été envoyé : connectez-vous avec votre mot de passe.");
          setChargement(false);
          return;
        }
        setPeutRenvoyer(true);
        setMessage("Compte créé ! Un e-mail de confirmation vient de vous être envoyé : cliquez sur son lien (pensez aux courriers indésirables). Si le lien ne s'ouvre pas, copiez-le dans la barre d'adresse du navigateur, puis connectez-vous.");
      }
    }

    if (error) {
      const brut = String(error.message || "");
      if (/email not confirmed/i.test(brut)) setPeutRenvoyer(true);
      setErreur(traduireErreurAuth(brut));
    } else {
      try { localStorage.setItem(CLÉ_DERNIER_EMAIL, email); } catch (_e) { /* stockage indisponible, sans conséquence */ }
    }
    setChargement(false);
  };

  if (pageLégale === "mentions") return <MentionsLegales onRetour={() => setPageLégale(null)} onNaviguer={setPageLégale} />;
  if (pageLégale === "cgv") return <CGV onRetour={() => setPageLégale(null)} onNaviguer={setPageLégale} />;
  if (pageLégale === "confidentialite") return <PolitiqueConfidentialite onRetour={() => setPageLégale(null)} onNaviguer={setPageLégale} />;
  // 24/09/2026 — "aide à l'inscription ou à l'ouverture, sur la 1ère
  // page" : accessible ici, avant même la création d'un compte, pas
  // seulement une fois connecté·e (voir EcranChoixEspace.jsx et
  // AppConnectée dans App.jsx pour les deux autres points d'entrée).
  if (pageLégale === "mode-emploi") return <ModeEmploi onRetour={() => setPageLégale(null)} />;

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "#f8f8f8", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      position: "relative", overflow: "hidden",
    }}>
      <PlumeAnimee />
      <div style={{
        background: "#fff", border: "0.5px solid #e5e5e5",
        borderRadius: 16, padding: "40px 48px", width: 380,
        position: "relative", zIndex: 1,
      }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          {/* 06/09/2026 — logo agrandi de 48 à 98px : trop petit comparé aux
              logos de l'écran d'accueil (98px dans le bandeau, 110px sur les
              cartes) — même taille que le bandeau Cursus Essentiel pour
              rester cohérent d'une page à l'autre. */}
          <img src="/logo-cursus.png" alt="Cursus" style={{ height: 98, width: 98, borderRadius: 16, marginBottom: 8 }} />
          <div style={{ fontSize: 28, fontWeight: 500, color: "#7F77DD", letterSpacing: "0.02em" }}>Cursus</div>
          {/* Texte clarifié (23/09/2026, demande de Joseph) — cette page est,
              en pratique, la SEULE page que voit un visiteur non connecté
              (App.jsx : `if (!user) return <PageConnexion />;`), donc la
              seule que les moteurs de recherche et IA de recherche peuvent
              lire pour comprendre ce qu'est Cursus. L'ancienne version
              (une ligne grise de 13px, "CursEdit pour écrire, CursAudit
              pour auditer, CursDecision pour décider") était trop courte
              pour ça : une IA de recherche a fini par décrire Cursus comme
              un outil de "gestion de parcours de formation" et "d'audit de
              conformité" faute de matière réelle à lire. Texte repris des
              accroches déjà écrites et validées dans EcranChoixEspace.jsx
              (le détail complet, lui, reste réservé aux comptes connectés).
              La riche description en accès libre côté SEO reste un
              compromis : plus de texte ici aide le référencement, mais
              cette page est d'abord un formulaire de connexion, pas une
              page de lancement dédiée (voir PageLancement.jsx, elle,
              seulement accessible une fois connecté). */}
          <p style={{ fontSize: 13, color: "#666", marginTop: 8, lineHeight: 1.5 }}>
            Cursus est une suite d'écriture et d'audit assistée par IA, pour les auteurs, essayistes et rédacteurs de documents longs.
          </p>
          <div style={{ fontSize: 11.5, color: "#999", marginTop: 6, lineHeight: 1.6, textAlign: "left" }}>
            <div><b style={{ color: "#8B2635" }}>CursEdit</b> — votre espace d'écriture accompagné par IA : structurer, rédiger et réviser un manuscrit.</div>
            <div style={{ marginTop: 3 }}><b style={{ color: "#0E3374" }}>CursAudit</b> — auditer un texte déjà écrit : preuve, cohérence, risques, sur une grille de critères.</div>
            <div style={{ marginTop: 3 }}><b style={{ color: "#0E7256" }}>CursDecision</b> — transformer une situation complexe ou floue en décision claire, argumentée et suivable.</div>
          </div>
          {/* 24/09/2026 — remonté du pied de page (lien discret parmi les
              pages légales) à un vrai bouton, ici : demande explicite de
              Joseph, "ne serait-ce que parce qu'il indique les premiers
              pas à l'inscription" — utile à voir AVANT même de remplir le
              formulaire, pas juste accessible en cherchant tout en bas. Le
              lien du pied de page reste aussi, pour qui revient plus tard.
              RENDU LUDIQUE (24/09/2026, suite) — demande explicite : "rendre
              l'accès au mode d'emploi plus ludique" en y incorporant la
              mascotte de Cursus, baptisée "Æncre" par Joseph (jeu de mots
              avec "encre") — la plume animée du logo, ici recadrée en
              portrait (public/aencre-icone.png, issu de l'illustration
              fournie). Léger mouvement continu (flottement) + réaction au
              survol, pour donner un peu de vie plutôt qu'un simple bouton
              texte. */}
          {/* 09/11/2026 — DEUX accès indépendants (décision de Joseph) : (1) le dossier thématique général, en cartouche SANS logo ;
              (2) un encadré lisible qui s'adresse aux auteurs : offre de lancement + accès à la vitrine des auteurs partenaires.
              L'aide Æncre (mode d'emploi) est sous le formulaire. Pages : src/components/Vitrine.jsx. */}
          {onDossier && (
            <button onClick={onDossier} style={{
              marginTop: 16, width: "100%", display: "block", padding: "10px 16px", borderRadius: 30, textAlign: "left",
              border: "0.5px solid #7F77DD40", background: "#F5F4FD", color: "#7F77DD", fontSize: 12.5, fontWeight: 500, cursor: "pointer", fontFamily: "inherit", lineHeight: 1.45,
            }}>
              <span style={{ fontSize: 10.5, letterSpacing: "0.06em", textTransform: "uppercase", color: "#1D9E75", fontWeight: 600, display: "block" }}>Dossier thématique</span>
              <b>Lire pour traverser</b> — la maladie, la fin de vie et le deuil
            </button>
          )}
          {onPartenaires && (
            <div style={{ marginTop: 10, background: "#EEEDFE", border: "1px solid #7F77DD55", borderRadius: 14, padding: "14px 14px 12px", textAlign: "left" }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: "#1a1a1a", marginBottom: 4 }}>Vous avez publié un livre ?</div>
              <div style={{ fontSize: 13, lineHeight: 1.55, color: "#333", marginBottom: 10 }}>
                {OFFRE_ACTIVE
                  ? <>Présentez-le sur Cursus et recevez <b>un mois d'accès Initié offert</b> (bêta) : offre réservée aux {PLACES_OFFRE} premiers nouveaux auteurs.</>
                  : <>Présentez-le sur Cursus, dans notre vitrine des auteurs partenaires.</>}
              </div>
              <button onClick={onPartenaires} style={{ background: "#7F77DD", color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px", fontSize: 12.5, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>
                Découvrir l'offre et nos auteurs partenaires
              </button>
            </div>
          )}
        </div>

        {/* Onglets */}
        <div style={{ display: "flex", borderBottom: "0.5px solid #e5e5e5", marginBottom: 24 }}>
          {[["connexion", "Connexion"], ["inscription", "Créer un compte"]].map(([id, label]) => (
            <button key={id} onClick={() => { setMode(id); setErreur(null); setMessage(null); }}
              style={{
                flex: 1, padding: "8px 0", border: "none", cursor: "pointer",
                background: "transparent", fontFamily: "inherit",
                fontSize: 13, fontWeight: mode === id ? 500 : 400,
                color: mode === id ? "#7F77DD" : "#999",
                borderBottom: mode === id ? "2px solid #7F77DD" : "2px solid transparent",
              }}>
              {label}
            </button>
          ))}
        </div>

        {/* Formulaire */}
        <div style={{ display: "grid", gap: 14 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#555", marginBottom: 5 }}>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && soumettre()}
              placeholder="vous@exemple.com"
              style={{ width: "100%", padding: "9px 12px", border: "0.5px solid #e5e5e5", borderRadius: 8, fontSize: 14, color: "#1a1a1a", fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#555", marginBottom: 5 }}>Mot de passe</label>
            <div style={{ position: "relative" }}>
              <input type={voirMotDePasse ? "text" : "password"} value={motDePasse} onChange={(e) => setMDP(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && soumettre()}
                placeholder="••••••••" autoFocus={!!email}
                style={{ width: "100%", padding: "9px 38px 9px 12px", border: "0.5px solid #e5e5e5", borderRadius: 8, fontSize: 14, color: "#1a1a1a", fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
              <button type="button" onClick={() => setVoirMotDePasse((v) => !v)}
                title={voirMotDePasse ? "Masquer" : "Afficher"}
                style={{
                  position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer", fontSize: 15,
                  padding: 4, color: "#999", lineHeight: 1,
                }}>
                {voirMotDePasse ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          {erreur && (
            <div style={{ background: "#FCEBEB", borderRadius: 7, padding: "8px 12px", fontSize: 12, color: "#A32D2D" }}>
              {erreur}
            </div>
          )}
          {message && (
            <div style={{ background: "#EAF3DE", borderRadius: 7, padding: "8px 12px", fontSize: 12, color: "#3B6D11" }}>
              {message}
            </div>
          )}

          <button onClick={soumettre} disabled={chargement || !email || !motDePasse}
            style={{
              background: chargement ? "#AFA9EC" : "#7F77DD", color: "#fff",
              border: "none", borderRadius: 8, padding: "10px",
              fontSize: 14, fontWeight: 500, cursor: chargement ? "default" : "pointer",
              fontFamily: "inherit", marginTop: 4,
            }}>
            {chargement ? "…" : mode === "connexion" ? "Se connecter" : "Créer le compte"}
          </button>
          {mode === "connexion" && (
            <button type="button" onClick={motDePasseOublie} disabled={chargement}
              style={{ background: "none", border: "none", color: "#7F77DD", fontSize: 12, cursor: "pointer", textDecoration: "underline", fontFamily: "inherit", padding: 0 }}>
              Mot de passe oublié ?
            </button>
          )}
          {peutRenvoyer && (
            <button type="button" onClick={renvoyerConfirmation} disabled={chargement || !email}
              style={{ background: "none", border: "none", color: "#7F77DD", fontSize: 12, cursor: email ? "pointer" : "default", textDecoration: "underline", fontFamily: "inherit", padding: 0 }}>
              Renvoyer l'e-mail de confirmation
            </button>
          )}

          {/* L'aide Æncre (mode d'emploi, premiers pas) est maintenant SOUS la connexion : retour de Joseph, 09/11/2026. */}
          <button onClick={() => setPageLégale("mode-emploi")} className="bouton-aencre"
            style={{
              marginTop: 22, width: "100%", display: "flex", alignItems: "center", gap: 10,
              padding: "7px 14px 7px 7px", borderRadius: 30, textAlign: "left",
              border: "0.5px solid #7F77DD40", background: "#F5F4FD", color: "#7F77DD",
              fontSize: 12.5, fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
            }}>
            <img src="/aencre-icone.png" alt="Æncre" className="aencre-avatar" style={{
              width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
              boxShadow: "0 2px 6px rgba(127,119,221,0.35)",
            }} />
            <span><b>Æncre</b> vous guide — mode d'emploi, premiers pas</span>
          </button>
          {/* 24/09/2026, suite — cette page tient entièrement dans l'écran
              (contrairement au Mode d'emploi, bien plus long, où Æncre
              accompagne le scroll — voir AencreGuide.jsx) : inutile de la
              faire voyager ici, seulement un mouvement sur place, comme
              soulevée par un souffle d'air — plus organique que le simple
              va-et-vient précédent (léger balancement horizontal en plus
              de la bascule verticale, easing asymétrique). */}
          <style>{`
            @keyframes aencre-flotte {
              0%   { transform: translate(0, 0) rotate(-3deg); }
              30%  { transform: translate(1px, -3px) rotate(2deg); }
              55%  { transform: translate(-1px, -1px) rotate(-1deg); }
              80%  { transform: translate(1px, -4px) rotate(3deg); }
              100% { transform: translate(0, 0) rotate(-3deg); }
            }
            .aencre-avatar { animation: aencre-flotte 4.2s ease-in-out infinite; }
            .bouton-aencre:hover .aencre-avatar { animation-play-state: paused; transform: scale(1.12) rotate(-6deg); }
            .bouton-aencre:hover { border-color: #7F77DD80; }
          `}</style>
        </div>

        <p style={{ fontSize: 11, color: "#bbb", textAlign: "center", marginTop: 24, lineHeight: 1.6 }}>
          Vos données sont stockées en toute sécurité sur Supabase.
        </p>

        {/* Pages légales (15/09/2026) — lien obligatoire, accessible sans
            connexion. Voir src/components/PagesLegales.jsx. */}
        <p style={{ fontSize: 10.5, color: "#ccc", textAlign: "center", marginTop: 10 }}>
          <button onClick={() => setPageLégale("mode-emploi")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "#ccc", fontSize: 10.5, fontFamily: "inherit", textDecoration: "underline" }}>Mode d'emploi</button>
          {" · "}
          <button onClick={() => setPageLégale("mentions")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "#ccc", fontSize: 10.5, fontFamily: "inherit", textDecoration: "underline" }}>Mentions légales</button>
          {" · "}
          <button onClick={() => setPageLégale("cgv")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "#ccc", fontSize: 10.5, fontFamily: "inherit", textDecoration: "underline" }}>CGV</button>
          {" · "}
          <button onClick={() => setPageLégale("confidentialite")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "#ccc", fontSize: 10.5, fontFamily: "inherit", textDecoration: "underline" }}>Confidentialité</button>
        </p>
      </div>
    </div>
  );
}

