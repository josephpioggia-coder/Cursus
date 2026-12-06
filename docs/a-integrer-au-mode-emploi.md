# À intégrer au mode d'emploi

File d'attente des nouveautés à expliquer à l'utilisateur·ice. **Règle** (décision de Joseph, 31/10/2026) : à chaque nouvelle modalité, fonctionnalité ou chose à savoir pour utiliser Cursus, ajouter une entrée ICI dans la même modification, rédigée du point de vue de l'utilisateur·ice. Quand une entrée est reprise dans le vrai mode d'emploi (`docs/mode-emploi.md` et l'écran `src/components/ModeEmploi.jsx`), la déplacer en bas sous « Déjà intégré ».

Chantier du manuel COMPLET : voir `docs/liste-attente.md` #6 (suite du #3). Fonctions du ruban à coder : #7.

Le mode d'emploi publié date du 24/09/2026 : tout ce qui suit lui est postérieur. Les entrées du 24/09 au 30/10 ont été reconstituées d'après le journal du projet (CLAUDE.md) ; chaque fonction est à revérifier dans l'appli avant publication.

Format : **Titre** — *où le trouver* — ce que ça fait, en une à trois phrases. Mentionner ce qui ne marche PAS ou reste limité.

## À intégrer

*(vide : tout est repris ci-dessous)*

### Texte de référence : un second chapitre à côté du vôtre, modifiable avec suivi (04/12/2026)
- **Où** : onglet **Affichage** du ruban › « Texte de référence » (bureau seulement). Un volet s'ouvre entre votre chapitre et le Co-pilote ; choisissez le chapitre à afficher dans la liste. ✕ pour fermer (vos annotations restent enregistrées).
- **À quoi ça sert** : relire un autre chapitre pendant que vous en écrivez un (ex. le chapitre 1 où l'on cite Descartes, à côté du chapitre sur le doute cartésien) et y noter ce que vous voudriez changer.
- **Comment ça marche** : c'est comme le suivi des modifications de Word. Ce que vous **ajoutez** apparaît en rouge souligné ; ce que vous **supprimez** reste visible en rouge barré. Le tout est enregistré tel quel. Boutons : ◀ ▶ (modification précédente / suivante), ✔ Accepter / ✖ Rejeter la modification sous le curseur, Tout accepter / Tout rejeter, « Copier la version corrigée ». La case « Suivi » décochée permet de modifier la copie sans laisser de trace.
- **Important** : le volet travaille sur une **copie annotée** — votre vrai chapitre n'est **jamais** modifié depuis ce volet. Pour retenir une modification, refaites-la ensuite dans le chapitre lui-même, ouvert à sa place dans l'éditeur.
- **Limites** : la fusion de deux paragraphes n'est pas suivie (elle est refusée : faites-la dans le chapitre) ; les notes de bas de page, tabulations et sauts de page n'apparaissent pas dans la copie ; si le chapitre change après vos annotations, un bandeau vous le dit et propose de repartir du texte actuel. Le Co-pilote ne voit pas ces annotations (il reçoit le texte original si vous joignez le chapitre). Enregistrement sur l'appareil, et sur le compte une fois la migration `2026-12-04-revisions-reference.sql` exécutée.

## Déjà intégré

*Intégré au mode d'emploi le 09/11/2026 (section « Démarrer en 5 minutes » et section 6, `docs/mode-emploi.md` et `src/components/ModeEmploi.jsx`). Les entrées détaillées ci-dessous restent la référence ; **chaque fonction est encore à revérifier dans l'appli avant de la présenter comme acquise** (le texte publié reste volontairement court).*


### Entrer dans Cursus
- **Installer Cursus sur l'écran d'accueil** (31/10/2026) — *écran de choix d'espace, tiroir ☰ en bas* — bouton « 📲 Installer Cursus ». Chrome / Edge / Samsung : installation en un clic. Firefox Android : menu ⋮ → « Installer » ou « Ajouter à l'écran d'accueil » (peut créer un simple raccourci si Android bloque l'installation). iPhone : Partager → Sur l'écran d'accueil. Firefox sur ordinateur ne sait pas installer une appli web : marque-page ou onglet épinglé.
- **Écran de choix à chaque nouvelle visite** (04/10/2026) — un nouvel onglet ou un clic sur cursus.pro ramène à l'écran de choix CursEdit / CursAudit ; un rechargement (F5) garde l'espace et le chapitre ouverts.
- **Liens directs vers un jeu** — `cursus.pro/?jeu=croises`, `fleches`, `codes`, `motus`, `boggle`, `long`, `pendu`, `echelle`, `meles`, `grille`, `livre`, `lecteur`, `cercle` ; `salle` = liste. Connexion nécessaire.

### Écrire (CursEdit)
- **Ruban à onglets** — *bureau* — onglets Accueil, Insertion, Mise en page, Références, Révision, Affichage, Aide. 📌 au survol d'un bouton = l'épingler sur l'Accueil. Les fonctions grisées arrivent plus tard.
- **Mise en forme à la Word** — sélecteur de Style (Normal, Titres 1 à 6, Citation), police, taille, interligne, retraits, casse (Aa), barré, indice/exposant, « Effacer la mise en forme ». Exportées vers Word.
- **🎨 Styles** — régler une fois police, taille, interligne, espacements des styles pour tout le livre (repris à l'export Word).
- **📄 Vue page et règle** — feuille avec marges ; glisser les bords de la règle pour les marges, les repères pour retraits, première ligne et taquets de tabulation (touche Tab).
- **Saut de page** (31/10/2026) — *ruban Insertion › Pages, ou Ctrl+Entrée* — insère un trait pointillé « Saut de page » : le texte qui suit commence sur une nouvelle page à l'export Word. Pour l'enlever : cliquer sur la croix ✕ du trait, OU placer le curseur au début du texte qui suit (ou à la fin du texte qui précède) et faire Retour arrière (ou Suppr). Chaque partie, chapitre et scène commence déjà sur une nouvelle page à l'export, inutile d'en ajouter. Le saut n'est visible que comme trait dans l'éditeur (pas de vraie pagination avant l'export) ; absent du menu ⋯ du téléphone (Ctrl+Entrée seulement avec un clavier).
- **En-têtes et numéros de page** (01/11/2026) — *ruban Mise en page › En-tête et pied de page* — fenêtre de réglage PAR LIVRE : position du numéro (bas ou haut, gauche / centre / droite), présentation (1, – 1 –, Page 1, 1 sur N) et texte libre dans les trois zones de l'en-tête et du pied de page. Dans un texte on peut écrire `{titre}`, `{page}` et `{pages}`. Les réglages s'appliquent à l'**export Word** (pas de pagination à l'écran) : la page de titre et le sommaire n'ont ni en-tête ni numéro, le livre commence à la page 1. Tant que rien n'est réglé, l'export reste identique. « Tout retirer » supprime tous les réglages. Pas encore : en-tête différent pour les pages paires / impaires, titre du chapitre courant dans l'en-tête, numéros en chiffres romains.
- **🧭 Questionnaire de démarrage** (01/11/2026) — *s'ouvre à la création d'un livre, et par le bouton « 🧭 Questionnaire de démarrage » de la page du livre* — 10 ou 11 questions, une par écran, sur l'intention du livre (pourquoi, idée centrale, lecteur, genre, ton, thèmes, ce que le livre ne doit jamais devenir, rôle du co-pilote, principes que l'IA ne doit pas violer). Toutes les réponses sont facultatives et modifiables ; chaque réponse est enregistrée en passant à la suivante ; « Plus tard » ferme sans rien perdre et le rappel ne revient plus pendant la session. La question « pure fiction, faits réels ou biographie ? » n'est posée que pour un roman. Le Co-pilote lit ces réponses comme ligne de conduite du livre. **Une fois la base terminée**, un écran propose des suites facultatives : « Pour affiner le projet » (6 questions : ce qui doit primer, lecteur non visé, niveau de langage, audace, énergie émotionnelle, malentendus à éviter) et, si le livre évoque des personnes réelles (témoignage, récit de vie, « faits réels », (auto)biographie), « Personnes réelles et précautions » (3 questions : personne identifiable, noms réels ou pseudonymes, risques juridiques — ce n'est pas un avis juridique). Le bouton « 🧭 Questionnaire de démarrage » rouvre cet écran.
- **Rechercher / remplacer** (Ctrl+F / Ctrl+H, ruban Accueil › Édition) — dans le chapitre ou « Tout le livre » ; casse, mot entier, accents. Cherche aussi les titres et les notes de bas de page. Volets Titres / Pages / Résultats avec total ; **les pages sont estimées** (pas de vraie pagination avant l'export). Chaque chapitre modifié est d'abord sauvegardé dans l'historique ; les titres n'ont pas d'historique (la confirmation montre avant → après).
- **🧹 Nettoyage mécanique** — typographie (points de suspension, espaces…) et repères de répétitions, sans IA ; Ctrl+Z annule ; instantané dans l'historique avant application.
- **↺ Historique** — instantanés aussi toutes les 5 min ; « Restaurer » sauvegarde d'abord le texte actuel.
- **📷 Lire une photo** — photographier une page papier → transcription fidèle (rien n'est corrigé) à relire avant insertion ; la photo n'est pas conservée.
- **Dictée vocale** — convertie avant envoi ; si une dictée échoue, réessayer.
- **Lecture à voix haute** — voix, vitesse, quota mensuel de caractères selon le palier (solde affiché dans l'en-tête).
- **Sur téléphone** — en-tête sur une ligne, menu « ⋯ » pour les actions, barre d'outils réduite + « Plus ▾ », Co-pilote en plein écran via le bouton flottant.
- **📊 Dossier de création** (vue projet) — document Word : dates, mots par jour, usage des outils d'IA. Indice de processus, pas une preuve juridique.

### Les IA
- **💬 Question rapide** (Ctrl+K, bouton Aide) — poser une question sans quitter le texte ; choix du modèle, de l'effort et du style ; « De mémoire » (à vérifier) ou « Avec sources ». Le chapitre n'est pas envoyé, seulement la sélection si vous le cochez. Un réglage recommandé est proposé et appliqué d'office.
- **✨ Correction rapide** — fautes seulement ou fautes + fluidité, revue carte par carte, un seul Ctrl+Z pour tout annuler ; bilan de relecture (signale, ne tranche pas).
- **🔎 Vérifier le fond** — avis de lecture (« est-ce que ça tient la route ? ») ; ne modifie jamais le texte ; propose parfois un remplacement copiable ou insérable.
- **« Vérifier les faits »** — recherche web, sources, calculs refaits ; « confirmé » = une source réelle existe, à lire soi-même.
- **📊 Profil de lisibilité** — lecture seule ; trop court (< 5 paragraphes) = pas d'orientation.
- **Co-pilote** — 🧭 *Guide directif* (directive visible et modifiable avant envoi), *Aide-moi à avancer*, chapitre précédent et plan du livre joints, « 💾 Mémoriser cette intention » en deux temps (relecture avant enregistrement). Il analyse le texte, pas la personne.
- **Scènes intimes** — l'IA conseille sans moraliser ; si elle décline d'écrire une scène explicite, un bandeau le dit : demander un avis plutôt qu'une réécriture.
- **❓ Aide** — « Pointer un bouton » pour savoir à quoi il sert ; proposer une réponse utile à la liste commune.

### Détente
- **Jeux de mots** (menu) — Scrabble (solveur, outils, partie contre l'ordinateur au doigt), Motus, Pendu, Boggle, Mots croisés/fléchés/codés, Mots en cercle, Échelle, Mots mêlés, Devine le livre, Quel lecteur es-tu ?, Au palmarès.
- **🧘 Pauses bien-être** — rappel discret après un long moment d'écriture (réglable, désactivable) ; mouvements doux, pas un avis médical.



## Exporter le questionnaire de démarrage (01/11/2026)
Où : 🧭 Questionnaire de démarrage → écran « Le questionnaire de base est enregistré » → carte « 📄 Exporter mes réponses ». Trois sorties : Word (.docx, questions + réponses par série, personnes en puces), copie du texte, sauvegarde .json. Les séries non commencées sont omises. Le document peut servir de pièce jointe pour CursAudit (pas d'import automatique).

## Questionnaire de démarrage : plusieurs réponses + « Autre » (01/11/2026)
Énergie émotionnelle (Q020), risques juridiques (Q019) et ton (Q010) acceptent plusieurs réponses. Sur les autres questions à choix, le champ « Autre (précisez) » s'ajoute au choix coché au lieu de l'effacer. L'export les présente en puces.

## Co-pilote : « la partie que j'ai marquée » (01/11/2026)
Dans la discussion avec le Co-pilote, le passage marqué avec le surlignage gris (bouton loupe de l'éditeur) est maintenant transmis : on peut écrire « reconstruis le dialogue de la partie marquée ». Sans marquage gris dans le chapitre, le Co-pilote le dit au lieu de deviner.

## Ruban : réorganiser « Mes fonctions », règle toujours visible (02/11/2026)
Accueil › Mes fonctions : survoler un bouton épinglé fait apparaître ◀ ▶ pour le décaler, ou le glisser-déposer sur un autre. La règle de la « Vue page » reste collée en haut de la zone de texte quand on fait défiler. Le ruban ne prend plus plus de 38 % de la hauteur de la fenêtre (il défile à l'intérieur si besoin) ; ▴ le réduit complètement.

## Ruban : une seule rangée qui défile (02/11/2026)
Sur un écran étroit, les fonctions d'un onglet restent sur UNE rangée et se parcourent avec la barre de défilement horizontale (ou la molette + Maj), au lieu de passer à la ligne et de manger de la place d'écriture.

## Barre de mise en forme : une seule rangée qui défile (02/11/2026)
Sur le bureau, la barre de mise en forme (Style, Police, Taille, G, I, S, couleurs…) reste sur UNE rangée : si l'écran est trop étroit, on la fait défiler horizontalement (barre fine sous la rangée, ou Maj + molette). Les palettes de couleur s'ouvrent sous leur bouton, sans être coupées. Sur mobile, elle garde son retour à la ligne.

## Rechercher / remplacer : caractères spéciaux (02/11/2026)
Dans la fenêtre Rechercher / remplacer, bouton « Plus >> » puis « Spécial ▾ » : le code choisi s'insère dans le champ où se trouve le curseur. À la main : `^s` espace insécable, `^t` tabulation, `^l` saut de ligne, `^w` espace blanc (un ou plusieurs ; utile pour supprimer les doubles espaces : `^w` → un espace), `^?` un caractère quelconque, `^#` un chiffre, `^$` une lettre, `^f` note de bas de page, `^g` image, `^^` un « ^ ». Dans « Remplacer par » : `^s`, `^t`, `^l`, `^^` et `^&` (le texte trouvé). Pas encore : `^p` (marque de paragraphe) et `^m` (saut de page) — annoncés dans la fenêtre. Dans « Tout le livre », remplacer par une tabulation, un saut de ligne ou chercher une note / image reste « à faire à la main » (signalé).

## Atteindre (Ctrl+G) (02/11/2026)
Ruban Accueil › Édition › « Atteindre », ou Ctrl+G, ou l'onglet « Atteindre » de la fenêtre Rechercher / remplacer. On choisit la destination : un chapitre ou une partie (liste), un intertitre du chapitre (liste), une ligne (numéros de la marge gauche), un paragraphe (les titres comptent comme des paragraphes), une page, une note de bas de page, une image. Pour les nombres : « 12 » = le n° 12 ; « +3 » / « −2 » = trois plus loin / deux plus haut depuis le curseur ; boutons Précédent / Suivant. Les pages sont ESTIMÉES (≈ 1 800 caractères par page, tout le livre) : Cursus n'a pas de pagination réelle avant l'export Word. Une page située dans un autre chapitre ouvre ce chapitre et s'y place.

## Rechercher / remplacer : début de mot, fin de mot (02/11/2026)
« Plus >> » dans la fenêtre Rechercher / remplacer : boutons « Début de mot » (« temp » trouve « temps » et « température », pas « longtemps ») et « Fin de mot » (« temps » trouve « longtemps » et « contretemps », pas « temporel »). Les deux ensemble = « Mot entier ». S'appliquent au chapitre comme à tout le livre.

## Rechercher par mise en forme (03/11/2026)
« Plus >> » dans Rechercher / remplacer › « Ce chapitre » : boutons de mise en forme (Gras, Italique, Souligné, Barré, Surligné, Couleur de texte, Police, Taille, Indice, Exposant). Champ « Rechercher » VIDE + une ou plusieurs mises en forme = tous les passages qui les portent toutes (suites continues de texte ; une note, une tabulation ou une image interrompt la suite), parcourus avec ◀ ▶. Avec un texte cherché, seules les occurrences entièrement ainsi mises en forme sont gardées. Limites : « Ce chapitre » seulement (« Tout le livre » ignore ces filtres) ; remplacer est désactivé tant qu'aucun texte n'est cherché (le remplacement avec mise en forme viendra ensuite).

## Remplacer avec mise en forme (03/11/2026)
« Plus >> » dans Rechercher / remplacer › « Ce chapitre » : bloc « Mise en forme du remplacement ». Chaque bouton passe de « neutre » à « + » (appliquer) puis « − » (retirer) puis neutre : Gras, Italique, Souligné, Barré, Surligné (jaune pâle), Indice, Exposant ; Couleur de texte, Police et Taille peuvent seulement être retirées. Avec un texte cherché : le texte est remplacé PUIS mis en forme (ex. « chat » → « lion » en gras). Sans texte cherché mais avec des filtres de mise en forme : seule la mise en forme change (ex. tout le gras → italique, ou toute la couleur retirée). Un seul Ctrl+Z annule « Tout remplacer ». Limites : ce chapitre seulement ; une note de bas de page n'est pas mise en forme ; pas de choix de couleur à appliquer.

## Rechercher par mise en forme dans « Tout le livre » (03/11/2026)
Les mêmes filtres de mise en forme (Plus >>) valent maintenant pour « Tout le livre » : champ vide + filtres = tous les passages en gras, en couleur, etc. de tous les chapitres, avec extraits ; un clic ouvre le chapitre. Les titres de chapitres et les notes de bas de page ne sont pas concernés. Dans le livre c'est une RECHERCHE seulement : « Tout remplacer dans le livre » est masqué tant qu'un filtre est actif (le remplacement avec mise en forme reste propre à « Ce chapitre »). Les chapitres non ouverts sont lus d'après leur HTML enregistré (gras = <strong>/<b>, italique = <em>/<i>, couleur / police / taille = style en ligne).

## Ignorer la ponctuation / les espaces (03/11/2026)
« Plus >> » dans Rechercher / remplacer : boutons « Ignorer la ponctuation » et « Ignorer les espaces » (comme dans Word), valables pour « Ce chapitre » et « Tout le livre », recherche comme remplacement. « cest » trouve « c'est » ; « peutêtre » trouve « peut être » et « peut-être » ; « 1000 » trouve « 1 000 ». Le texte trouvé est remplacé en entier (ponctuation et espaces compris). Les limites de mot (Mot entier, début, fin) se contrôlent sur le texte d'origine. Limite : avec des codes spéciaux (^s, ^t…) dans le champ, ces deux options sont ignorées.

## Statistiques (03/11/2026)
Ruban Révision › Vérification › « Statistiques » (aussi épinglée par défaut dans « Mes fonctions »). Fenêtre non bloquante avec trois portées : Sélection (si un passage est sélectionné), Ce chapitre, Tout le livre (corps du livre ; case pour inclure réserve, notes de cadrage, brouillons). Affiche : mots, caractères (avec et sans espaces), paragraphes, phrases (estimation d'après . ! ? …), notes de bas de page, pages estimées (1 800 caractères par page : pas de pagination réelle avant l'export), mots par phrase, mot le plus long, temps de lecture silencieuse (230 mots/min) et à voix haute (150 mots/min), et les mots les plus employés (4 lettres et plus, au moins 3 fois, mots courants exclus) pour repérer les répétitions. Se met à jour pendant qu'on écrit. Ne modifie jamais le texte, aucune IA. Les chapitres non ouverts sont comptés d'après leur dernier texte enregistré.

## Rechercher : liste des résultats avec numéro de ligne (03/11/2026)
Dans Rechercher / remplacer › « Ce chapitre », sous les boutons ◀ ▶, la liste de TOUS les résultats : « 12 / 155 — ligne 48 », puis l'extrait avec le passage trouvé surligné. Un clic va au passage (le panneau reste ouvert, le résultat courant est en violet). Utile quand l'expression n'est pas tout à fait la bonne : on repère d'un coup d'œil le bon passage sans tout parcourir. Le numéro de ligne est celui de la marge gauche (absent si les numéros de ligne ne sont pas affichés). Les 300 premiers résultats sont listés ; ◀ ▶ parcourt tous les résultats. Fonctionne aussi pour la recherche par mise en forme seule.

## Le Co-pilote voit les numéros de ligne (03/11/2026)
Dans le fil de discussion du Co-pilote (toutes les cartes, « Aide-moi à avancer », Guide directif), le texte du chapitre lui est envoyé avec les numéros de ligne de la marge gauche de l'éditeur (« [L12] … »). On peut donc écrire « regarde la ligne 26 » ; le Co-pilote cite à son tour « ligne 26 » avec un court extrait. Limites : ce sont des lignes d'écran, elles changent si on redimensionne la fenêtre ou modifie le texte ; sur mobile (éditeur masqué sous le Co-pilote) les numéros ne sont pas disponibles et le texte part sans repères. Le bouton « Analyser » et les autres onglets n'utilisent pas encore ces repères.

## Rechercher : un clic sur un résultat amène au passage (03/11/2026)
Corrigé : cliquer un résultat de la liste (ou ◀ ▶) fait maintenant défiler le texte jusqu'au passage, même quand le curseur est resté dans le panneau de recherche.

## Co-pilote : plus de résultat perdu en quittant le chapitre (03/11/2026)
Une demande lancée au Co-pilote (onglets Suggestions, Personnages, Références, Cohérence, Vérification, conseils de recomposition, « Aide-moi à avancer », page blanche, définition du projet) continue et son résultat est CONSERVÉ même si on change de chapitre ou si on quitte l'éditeur : en revenant sur le chapitre, on retrouve le résultat (ou l'indicateur « en cours » si la réponse n'est pas arrivée). Lancer une analyse dans un onglet n'annule plus celle d'un autre onglet ; seule une nouvelle demande de la même sorte remplace la précédente. Les résultats de l'analyse d'un chapitre ne s'affichent plus chez le chapitre suivant. Les résultats d'analyse et les fils de discussion restent enregistrés avec votre compte ; les conseils de recomposition, « Aide-moi à avancer », la page blanche et la définition du projet sont gardés sur CET appareil (autre appareil : ils n'apparaissent pas). Fermer la page du navigateur PENDANT une réponse l'interrompt, comme avant.

## Les fenêtres de l'éditeur gardent leurs résultats (03/11/2026)
Correction rapide, Vérifier les faits, Vérifier le fond, Profil de lisibilité, Lire une photo et Question rapide : fermer la fenêtre (✕ ou « Fermer ») ou changer de chapitre n'interrompt plus la demande et ne fait plus perdre un résultat déjà payé. En rouvrant la fenêtre sur le même chapitre, on retrouve le résultat (ou « en cours » si la réponse n'est pas arrivée). Un résultat ne disparaît que si vous le décidez : « Tout refuser » (Correction rapide), « Oublier ce résultat » (Vérifier les faits), « Relancer » (avis sur le fond, profil), « Oublier ces lectures » (Lire une photo), « Effacer ces réponses » (Question rapide), ou quand vous appliquez / insérez le résultat. Seul « Annuler » arrête une demande en cours. Les résultats sont gardés sur CET appareil, par chapitre ; Lire une photo ne garde que le texte lu, pas la photo. Le texte du chapitre peut avoir changé entre-temps : la Correction rapide n'applique que les paragraphes restés identiques. Fermer l'onglet du navigateur pendant une réponse l'interrompt toujours.

## Co-pilote : filet de sécurité local pour les analyses (03/11/2026)
Chaque analyse (Suggestions, Personnages, Références, Cohérence, Vérification) est aussi gardée sur l'appareil ; un rechargement de page (F5, Ctrl+F5) la retrouve même si l'enregistrement sur le compte a échoué. Les analyses faites AVANT cette mise à jour ne sont pas récupérables si elles n'avaient pas été enregistrées.

## Enregistrement du texte : plus sûr, et visible (03/11/2026)
Le témoin à côté du titre du chapitre n'affiche « Sauvegardé » que lorsque le compte a CONFIRMÉ l'enregistrement. En cas d'échec, Cursus réessaie trois fois puis affiche en rouge « NON ENREGISTRÉ — ne rechargez pas » : ne fermez pas la page, copiez votre texte si besoin. Une copie de sécurité du chapitre est aussi gardée sur l'appareil : si la page est rechargée avant que l'enregistrement n'ait abouti, un bandeau propose de « Récupérer ce travail ». Le navigateur demande confirmation si vous quittez la page avec du texte non enregistré. Attention : n'ouvrez pas le même chapitre sur deux appareils ou deux onglets à la fois (le plus ancien peut écraser le plus récent) ; fermez l'ancien avant de reprendre ailleurs.

## Chapitre modifié sur deux appareils : plus d'écrasement silencieux (03/11/2026)
Si un chapitre est modifié depuis un autre appareil ou un autre onglet pendant que vous l'avez ouvert, Cursus n'écrase plus rien. Au retour sur l'écran : (1) si vous n'aviez rien de non enregistré, la version la plus récente est chargée automatiquement (un avis vert l'indique, l'ancienne est dans l'historique ↺) ; (2) si vous aviez du texte non enregistré ET que le compte contient un autre texte, un encadré rouge propose « Garder MA version » ou « Prendre la version du compte » — l'autre version est toujours conservée dans l'historique, rien n'est perdu. Tant que vous n'avez pas choisi, rien n'est enregistré et le témoin affiche « CONFLIT ». Conseil : évitez quand même d'écrire dans le même chapitre sur deux appareils à la fois.

## Co-pilote : le passage surligné est mieux pris en compte (03/11/2026)
- « Aide-moi à avancer » tient désormais compte du passage marqué avec le surlignage « à analyser » (loupe de l'éditeur) : il est joint à la demande et sert de point d'attention. Dans les échanges (cartes, Guide directif), un passage marqué est l'objet par défaut de vos questions (« ici », « ce passage »).
- Nouveau bouton « 🧩 Conseils de recomposition (partie surlignée) » à côté de « (chapitre entier) » : mêmes conseils, limités aux passages surlignés — moins cher qu'un chapitre entier. Grisé tant qu'aucun passage n'est surligné. Le résultat indique s'il porte sur le chapitre entier ou la partie surlignée ; une nouvelle demande remplace le résultat précédent.

## Le Co-pilote cite les numéros de ligne partout (03/11/2026)
Quand le Co-pilote analyse le chapitre entier (Suggestions, Personnages, Références, Cohérence, Conseils de recomposition « chapitre entier », Aide-moi à avancer) ou répond dans un échange, il cite maintenant les numéros de ligne de la marge gauche de l'éditeur, avec un court extrait : « (ligne 26) », « (lignes 26-28) ». Pratique pour retrouver et remplacer un passage dans un long texte. Limites : ce sont des lignes d'écran — elles changent si vous modifiez le texte ou redimensionnez la fenêtre (après plusieurs remplacements, relancez ou vérifiez les extraits) ; pas de numéros quand l'analyse porte seulement sur une sélection ou sur le passage surligné, ni sur mobile quand le texte est masqué sous le Co-pilote ; l'onglet Vérification n'en donne pas.

## Co-pilote : le chapitre est précisé quand le passage cité n'est pas dans le chapitre ouvert (03/11/2026)
Les numéros de ligne cités par le Co-pilote valent pour le chapitre ouvert. Quand il cite un passage d'un autre chapitre (par exemple le chapitre précédent que vous avez joint), il nomme ce chapitre par son titre au lieu de donner un numéro de ligne.

## Confirmation de l'adresse e-mail à l'inscription (05/11/2026)
Après « Créer le compte », un e-mail de confirmation est envoyé : cliquez sur le lien (vérifiez les courriers indésirables). Si le lien ne s'ouvre pas, copiez-le dans la barre d'adresse de votre navigateur, ou revenez sur cursus.pro et connectez-vous (votre compte est peut-être déjà confirmé). Si le lien a expiré ou a déjà été utilisé, la page de connexion l'explique et propose « Renvoyer l'e-mail de confirmation ».

### Entrer dans CursEdit : abonnement ou code (06/11/2026)
- **Accès à CursEdit** — *après connexion, espace CursEdit* — sans abonnement actif, une page « Active ton accès à CursEdit » s'affiche à la place de l'éditeur. Choisir une formule ; un **code promotionnel / code cadeau** se saisit dans la case « Code promotionnel » **avant** de cliquer sur « Choisir » (montant 0 € si le code est à 100 %). L'écran se met à jour tout seul après le paiement. Abonnement annulé depuis moins de 3 mois : lecture seule ; plus de 3 mois : cette page.
- **Paiement et adresse e-mail** (06/11/2026) — sur la page de paiement, l'adresse est celle du compte connecté et ne peut pas être modifiée : l'abonnement (ou le code) est toujours activé sur le compte avec lequel on s'est connecté·e.
- **Connexion et confirmation de l'adresse** (06/11/2026) — *écran de connexion* — le lien « Renvoyer l'e-mail de confirmation » n'apparaît que lorsque c'est utile (compte tout juste créé, ou connexion refusée parce que l'adresse n'est pas confirmée). Si l'adresse a déjà un compte, l'écran le dit au lieu d'annoncer une création : il suffit de se connecter. Les erreurs courantes sont expliquées en français.
- **CursAudit : texte sans titres de chapitre** (07/11/2026) — *écran de création d'un audit* — si le fichier Word n'a presque aucun titre de chapitre détecté (ou une segmentation irrégulière), un encadré rouge bloque la création : corriger la mise en forme dans le traitement de texte (appliquer les styles « Titre 1 » / « Titre 2 ») puis réimporter, ou commander la mise en page. Le compte propriétaire peut passer outre ; pas les clients.
- **Confidentialité de vos textes** (07/11/2026) — *Politique de confidentialité, lien en bas de l'écran de connexion* — précise quand vos textes, photos et enregistrements audio sont envoyés à un prestataire d'IA (uniquement quand vous lancez un outil, ou en mode automatique), ce que Cursus ne fait pas (pas d'entraînement de modèles avec vos contenus, pas de vente) et ce que les prestataires conservent selon leurs propres conditions.
- **Joindre une image ou un texte à une question du Co-pilote** (08/11/2026) — *Co-pilote, zone de saisie de tout échange (cartes d'analyse, « Aide-moi à avancer », Guide directif)* — le bouton rond « + » joint une image (JPG, PNG, WebP, GIF) ou un texte (.txt, .md, .csv, .docx) ; on peut aussi coller une image avec Ctrl+V. Maximum 3 images et 2 textes par question, textes limités à 12 000 caractères (avertissement si tronqué). La pièce n'accompagne QUE ce message : le fil n'en garde que le nom, il faut la rejoindre pour une autre question. Une image consomme davantage de votre quota. Rien n'est envoyé avant « Envoyer ».
- **Jeu « Lire pour traverser »** (09/11/2026) — *menu « Jeux de mots », ou lien direct `cursus.pro/?jeu=deuil`* — livres sur la maladie, la fin de vie et le deuil. Deux jeux : « Devine le livre » (cinq indices, sept livres) et « Auteurs et genres » (qui a écrit quoi, dans quelle catégorie ranger chaque livre). Sujet sensible : un avertissement s'affiche, pas de chronomètre, on peut passer une question. Gratuit, sans IA.
- **Dossier thématique « Lire pour traverser »** (09/11/2026) — *page de connexion, cartouche sous la présentation* — sélection de lectures sur la maladie, la fin de vie et le deuil, classées par genre (romans, témoignages, essais, philosophie), ouverte à tous. Le jeu du même nom (salle de jeux) en reprend les livres.
- **Offre aux auteurs et vitrine des auteurs partenaires** (09/11/2026) — *page de connexion, encadré « Vous avez publié un livre ? »* — un mois d'accès Initié offert (bêta) aux 30 premiers nouveaux auteurs dont le livre est présenté ; le bouton ouvre la page de nos auteurs partenaires (leurs livres, avec leur accord ; « Les premières fiches arrivent bientôt » tant qu'il n'y en a pas) et l'offre en détail avec le contact.
- **Jeu « Au palmarès » retiré de la salle des jeux** (09/11/2026) — ses chiffres de ventes (semaine 39) ne sont plus à jour ; il reviendra avec des données actualisées. La fiche de fin de manche de « Devine le livre » n'affiche plus le rang des ventes.
- **Fiche de présentation d'un livre : remplir en ligne ou télécharger** (09/11/2026) — *page de connexion › « Découvrir l'offre et nos auteurs partenaires », encadré « Vous avez publié un livre ? »* — deux façons de fournir sa fiche : « ✍️ Remplir la fiche en ligne » (titre, nom, accroche et accord obligatoires ; le bouton « Préparer mon e-mail » ouvre votre messagerie avec la fiche ; « Copier la fiche » en secours) ou « ⬇️ Télécharger la fiche (Word) » à remplir puis à renvoyer par e-mail. Rien n'est envoyé ni publié par le site lui-même ; la couverture se joint à l'e-mail ; la fiche n'est publiée qu'avec l'accord écrit de l'auteur, qui la voit avant.

## Mode Auto du Co-pilote et quota de voix (15/11/2026)
- Interrupteur « Auto » du Co-pilote : analyse l'onglet ouvert maintenant, puis toutes les 10 min, SEULEMENT si le texte a changé ; la bannière indique la prochaine analyse. Chaque analyse consomme le quota d'analyses IA.
- Le plafond « lecture à voix haute » des paliers (en minutes d'écoute) ne limite ni l'écriture ni la taille d'un livre audité : il ne compte que les textes lus à voix haute.

## Tarifs Initié / Auteur / Studio : prix maintenu (15/11/2026)
Les cartes des trois paliers précisent : prix maintenu une fois CursDecision opérationnel ; les nouveaux abonnés paieront alors 12 € de plus par mois.

## Changer de formule (15/11/2026)
Dans « Tarification » (compte déjà abonné) : la formule actuelle est marquée, les formules supérieures proposent « Passer à … ». Une fenêtre montre le montant exact (nouvelle période au prix de la nouvelle formule, part non utilisée de l'ancienne déduite, un seul paiement) ; la nouvelle période commence le jour du changement. Choisir « Annuel » avant de cliquer si l'abonnement est annuel. Redescendre : écrire au support (effet à l'échéance).

## Co-pilote : copier ou insérer une réponse (15/11/2026)
Sous chaque réponse du Co-pilote (fil de discussion) : « 📋 Copier » et « ↪ Insérer dans le texte ». L'insertion ajoute la réponse après la sélection ou au curseur du chapitre ouvert, sans rien remplacer ; Ctrl+Z annule. Impossible en lecture seule.

## Prix hors TVA et rappel de renouvellement (15/11/2026)
Les prix affichés sont hors TVA ; la TVA de votre pays est calculée à la commande d'après votre adresse de facturation (que Stripe demande). Les abonnements annuels sont reconduits tacitement : un e-mail de rappel est envoyé 30 jours avant l'échéance, avec le montant ; pour annuler, écrire à l'adresse de contact (effet à la fin de la période payée).

## Annuler mon abonnement (15/11/2026)
Page « Tarification », bloc « Mon abonnement » : « Annuler mon abonnement » puis « Confirmer l'annulation ». Vous gardez l'accès complet jusqu'à la fin de la période déjà payée (pas de remboursement) ; un abonnement Découverte mensuel s'arrête au plus tôt à la fin de ses 3 mois d'engagement. « Reprendre mon abonnement » annule l'annulation tant que l'abonnement n'est pas terminé.

- **Usage IA** (réservé au propriétaire, menu « Usage IA ») : tokens réellement consommés par modèle, pour calculer le coût réel des analyses. Pas destiné aux clients.

- **Annuler un abonnement annuel** (Tarification › Mon abonnement) : possible jusqu'à 30 jours avant l'échéance (la date limite est affichée) ; passé ce délai l'abonnement est renouvelé. Rappel envoyé par e-mail environ 45 jours avant. Abonnement mensuel : annulation à tout moment. L'abonnement va toujours jusqu'à la fin de la période payée, sans remboursement.

- **Pause d'abonnement** (Tarification › Mon abonnement, abonnements MENSUELS) : 1 à 3 mois, une fois par 12 mois, pas pendant l'engagement de Découverte. Elle commence à la fin de la période déjà payée ; pendant la pause : rien n'est facturé, lecture seule (textes lisibles et exportables, pas d'IA ni de modification), formule et prix conservés ; reprise automatique, ou « Reprendre maintenant » (nouvelle période payée tout de suite). On peut annuler la pause programmée, ou annuler l'abonnement pendant la pause.

- **Dictée vocale refaite (🎙 de la barre d'outils de l'éditeur)** (26/11/2026, 2e version) : un clic sur le micro ouvre tout de suite une boîte. Tu parles sans rien attendre : Cursus découpe ta voix aux silences (une phrase à la fois) et met chaque phrase au propre en arrière-plan ; le texte définitif apparaît quelques secondes après chaque phrase, pendant que tu continues. En gris : ce qui est dit mais pas encore au propre (aperçu approximatif du navigateur, Chrome et Edge ; sans cela la boîte indique « N passages en cours de mise au propre »). « ⏸ Pause » n'attend rien : tu peux relire et corriger dans la boîte, ou « 🎙 Reprendre l'enregistrement » tout de suite (le texte s'ajoute à la suite). « Insérer dans le texte » met le tout au curseur à la fin ; il attend juste l'arrivée du dernier passage. Fermer (✕ ou le micro) demande confirmation s'il y a du texte non inséré. Limites : un passage qui échoue garde son aperçu approximatif, avec un message ; le découpage se fait sur les silences, parle avec de petites pauses entre les phrases.

- **Codes vocaux de la dictée** (🎙, boîte de dictée) (26/11/2026) : pour écrire un signe en parlant, dis « **code** » puis le signe : « code virgule » → `,` · « code point » → `.` · « code point d'interrogation » → `?` · « code point d'exclamation » → `!` · « code point-virgule » → `;` · « code deux points » → `:` · « code points de suspension » → `…` · « code à la ligne » (ou « code nouvelle ligne », « code paragraphe ») → nouveau paragraphe · « code guillemets » → `« »` (le premier ouvre, le suivant ferme) · « code parenthèse » → `( )` · « code crochets » (ou « code brackets ») → `[ ]`. Sans le mot « code », rien ne change : « un point de vue » reste du texte. Une consigne en phrase (« entre guillemets pour… ») n'est pas un code : elle est écrite telle quelle. La liste est dans la boîte (« Liste des codes ») ; la case « Codes vocaux » les désactive (réglage mémorisé sur l'appareil). À l'insertion, chaque « code à la ligne » devient un nouveau paragraphe dans le chapitre.


### Dictée : « code apostrophe » et codes personnels (26/11/2026)
Dictée (🎙) › « Liste des codes » : « code apostrophe » écrit ’ collée aux mots (« l code apostrophe arbre » → « l’arbre »). Sous « Ajouter un code » : on crée ses propres codes (ex. « émoji coeur » → ❤️ ; case « Coller aux mots voisins »), supprimables par ✕. Mémorisés sur l'appareil. Il faut toujours dire « code » avant.

### Dictée : parenthèses imbriquées (26/11/2026)
« code ouvrez trois parenthèses » → (((, « code fermez deux parenthèses » → )) ; idem crochets et guillemets. Exemple : « code ouvrez trois parenthèses kkk code ouvrez la parenthèse dlmlsd code fermez la parenthèse et qms code ouvrez la parenthèse qsdf code fermez deux parenthèses code virgule lfkdj code fermez la parenthèse » → (((kkk (dlmlsd) et qms (qsdf)), lfkdj). Nombres : un à cinq ou en chiffres.

### Bouton « Aide » : page blanche corrigée (26/11/2026)
Le bouton Aide (barre du haut, éditeur, ruban) ouvre à nouveau la fenêtre « Question rapide » ; si une fenêtre plante un jour, un message avec « Fermer » s'affiche au lieu d'une page blanche.

### Aide / Question rapide : recherche web par défaut (26/11/2026)
Le mode par défaut est « 🌐 Recherche web » (citations, faits, sources avec liens). « De mémoire » reste disponible (plus rapide, moins cher) mais ne doit pas servir pour une citation. Le choix est mémorisé sur l'appareil.

### 📖 Interroger le livre (26/11/2026)
Co-pilote (colonne de droite) › bouton « 📖 Interroger le livre ». Pose une question à **tous les chapitres** du projet : (1) vous écrivez la question ; (2) vous choisissez les mots à chercher (ou « ✨ Proposer des mots ») et Cursus compte, gratuitement, les passages trouvés pour chaque mot ; (3) catégories de classement : les vôtres ou « ✨ Proposer des catégories » ; (4) un **devis** (tokens estimés, équivalent en analyses) s'affiche avant tout appel payant ; (5) « ▶ Lancer le relevé » : l'IA classe chaque passage repéré. Résultat : catégories avec effectifs, citations exactes (vérifiées mot pour mot dans votre texte, les autres sont écartées et comptées), chapitre et numéro de paragraphe, indication « nommé » ou « déduit » et **voix** (autrice, préface, citation d'un tiers, témoignage), lien « voir dans le texte », copie et téléchargement. Le relevé est gardé sur cet appareil. Limites : la recherche par mots ne trouve que les passages qui contiennent ces mots ; le classement est une lecture de l'IA (à contrôler) ; un mot cherche les mots qui commencent ainsi (« aim » trouve aime, aimer ; « =aime » le mot exact) ; les chapitres jamais ouverts peuvent ne pas avoir leur texte chargé.

### Mot de passe oublié (28/11/2026)
- Où : page de connexion, onglet « Connexion », lien « Mot de passe oublié ? » sous le bouton. Saisir son adresse e-mail d'abord.
- Ce que ça fait : un e-mail est envoyé avec un lien (à ouvrir dans le navigateur, usage unique) ; il ouvre un écran « Nouveau mot de passe » (8 caractères minimum, à répéter), puis on entre dans Cursus connecté·e.
- Limites : le message est le même que l'adresse ait un compte ou non ; si le lien a déjà servi ou expiré, recommencer ; vérifier les courriers indésirables.


### Co-pilote : « Joindre un chapitre du livre » (04/12/2026)
Dans le « + » de la zone de question du Co-pilote : 📖 « Joindre un chapitre du livre » ouvre la liste des chapitres ; le chapitre choisi est joint à CETTE question seulement (jusqu'à 40 000 caractères, au-delà il est tronqué et le dit). Compte parmi les 2 textes maximum par question. Le Co-pilote ne lit jamais un autre chapitre sans cela. Et « Analyser seulement les 8 000 premiers caractères » dans l'encadré orange quand le texte est trop long.

### Co-pilote : chapitre cité = joint automatiquement (04/12/2026)
Quand une question du Co-pilote cite « le chapitre 1 » (ou « chapitre deux ») ou le titre d'un chapitre (6 lettres minimum), ce chapitre est joint tout seul à la question (2 au plus, jusqu'à 40 000 caractères chacun). Il apparaît dans le fil comme pièce jointe. Case à décocher dans le « + » : « Joindre automatiquement un chapitre cité… » (mémorisé sur l'appareil).

## Co-pilote : lecture du volet « Texte de référence » (04/12/2026)
Volet ouvert, le Co-pilote le lit automatiquement à chaque question, avec vos modifications (ajouts / suppressions) ; le vrai chapitre n'est pas modifié. Désactivable : « + » › case « Lire le volet… ». Consomme du quota comme une pièce jointe (jusqu'à 40 000 caractères).

## Mise en forme dans le volet « Texte de référence » (04/12/2026)
Le volet s'ouvre à gauche du texte, sous le même ruban. Cliquez dans le volet : les boutons de l'onglet Accueil (gras, italique, barré, surlignage, couleur…) s'appliquent alors au volet ; cliquez dans le chapitre pour qu'ils s'appliquent de nouveau au chapitre. Les autres onglets du ruban visent toujours le chapitre.

## Travailler sur deux chapitres en même temps (04/12/2026)
Avec le volet « Texte de référence » à gauche, cliquez dans le volet ou dans le chapitre : l'Accueil (mise en forme), Copier tout, Lire à voix haute, Statistiques, Profil de lisibilité, Vérifier le fond et Vérifier les faits s'appliquent au texte où se trouve votre curseur. Correction rapide, Nettoyage mécanique, Rechercher/remplacer et les insertions (image, note, saut de page) restent réservés au chapitre.

### Texte de référence : ligne vide impossible à effacer (04/12/2026)
Corrigé : Retour arrière / Suppr près d'un paragraphe vide n'ajoute plus de ligne vide ; une ligne vide déjà présente s'efface normalement. Après mise à jour, faire Ctrl+F5.

### Texte de référence : « ＋ Ajouter un texte » (04/12/2026)
Dans le volet « Texte de référence », le bouton « ＋ Ajouter un texte » : on donne un titre, on colle le texte, on choisit dans la liste des parties / chapitres / scènes « Placer juste après » ; le texte devient un nouvel élément du livre au même niveau que celui choisi (sans choix : nouvelle partie à la fin). Il s'affiche ensuite dans le volet. Une ligne vide dans le texte collé = nouveau paragraphe.

### Texte de référence : « 🧹 Lignes vides » et « ↺ Repartir du texte » (04/12/2026)
Barre du volet : « 🧹 Lignes vides » supprime les lignes vides du volet (sans les marquer en rouge ; Ctrl+Z annule) ; « ↺ Repartir du texte » efface toutes les annotations du volet et recharge le texte actuel du chapitre (le vrai chapitre n'est jamais touché).

## CursAudit : auditer un livre de CursEdit sans réimporter le Word (06/12/2026)
Dans « Nouvel audit », section « Texte à auditer » : 3e onglet **« Un livre de CursEdit »** → on choisit le livre dans la liste. Les chapitres (zone « corps » : pas la réserve, les notes de cadrage ni les brouillons) et leurs images sont copiés tels qu'ils sont à cet instant ; le découpage en chapitres vient directement du livre (plus de détection de titres Word). Les notes de bas de page ne sont pas transmises ; un chapitre sans texte est listé « absent de l'audit ». C'est une COPIE : si on corrige ensuite le livre, l'audit ne bouge pas tout seul.
**Mise à jour :** dans l'écran de l'audit, tant que le découpage en chapitres n'est PAS confirmé, le bouton « 🔄 Mettre à jour depuis CursEdit » relit le livre et remplace le texte de l'audit (aperçu gratuit et pré-audit déjà calculés sont effacés, aucun frais). Après confirmation du découpage ou si l'audit est déjà payé et que le livre a grandi de plus de 10 %, il faut créer un nouvel audit.
