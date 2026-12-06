# Cursus — notes pour Claude Code

## Æncre — mascotte de Cursus

"Æncre" (jeu de mots avec "encre") est la mascotte de Cursus : une plume
anthropomorphe au visage souriant, trempée dans un encrier, tirée d'une
illustration fournie par Joseph le 24/09/2026. Nommée par Joseph.

Assets conservés dans le dépôt (public/, donc servis tels quels et
disponibles pour toute réutilisation future) :

- `public/aencre-icone.png` — portrait carré (200×200) recadré sur le
  visage, utilisé en avatar rond. Usage actuel : bouton "mode d'emploi"
  de la page de connexion (`src/lib/auth.jsx`).
- `public/aencre-complet.jpg` — plan plus large (620×960), plume entière
  + encrier + livre "Cursus" en arrière-plan. Pas encore utilisé
  ailleurs — disponible pour une prochaine intégration (page d'accueil,
  mode d'emploi, écran de bienvenue, etc.) sans redemander l'image à
  Joseph.
- `public/aencre-complet-detoure.png` — même cadrage que
  `aencre-complet.jpg` (plume entière + encrier), mais détourée : livre
  et arrière-plan supprimés, fond transparent (PNG, ~620×870). Généré le
  24/09/2026 par découpe automatique (rembg/isnet). Sert de source aux
  deux découpes ci-dessous — pas utilisée telle quelle ailleurs.
- `public/aencre-plume-detouree.png` et `public/aencre-encrier-detoure.png`
  — `aencre-complet-detoure.png` séparée en deux (24/09/2026, découpe au
  niveau du "cou" le plus fin du filet d'encre qui relie plume et
  encrier) pour pouvoir les animer indépendamment. Usage actuel :
  `AencreGuide.jsx`, dans la marge droite du Mode d'emploi
  (`ModeEmploi.jsx`) — l'encrier est un élément de page NORMAL
  (`position: absolute`, pas `fixed`), posé près du titre : il défile
  AVEC le contenu et disparaît par le haut en lisant, comme le titre
  lui-même. La plume, elle, reste "fixed" à l'écran : posée près de
  l'encrier au repos, elle s'en détache dès qu'on scrolle et
  descend/remonte avec la progression de lecture (voir aussi le
  commentaire d'en-tête d'`AencreGuide.jsx` pour le piège `conteneurRef`
  — le scroll écouté doit être celui du propre conteneur de la page, pas
  celui de la fenêtre, sans quoi le positionnement de la plume comme de
  l'encrier casse selon l'endroit d'où le Mode d'emploi est ouvert).

Deux logiques d'animation distinctes selon que la page tient dans
l'écran ou non — à garder pour toute future intégration :
- Page qui tient dans l'écran (ex. connexion, `auth.jsx`) : inutile de
  faire voyager la plume, juste un léger mouvement sur place ("comme
  soulevée par un souffle d'air") — `@keyframes aencre-flotte`.
- Page plus longue que l'écran (ex. Mode d'emploi) : l'encrier défile
  normalement avec le contenu, la plume seule reste à l'écran et suit la
  progression du scroll — `AencreGuide.jsx`.

Avant de demander une nouvelle version, un nouveau recadrage ou un
nouveau détourage de cette image, vérifier si l'un des fichiers
ci-dessus convient déjà.

## Cartes flottantes — colonne gauche de la page de connexion

`public/cartes/*.webp` (LES 28 fichiers de la planche, ~370 Ko au
total) — recadrages individuels d'une planche de référence fournie par
Joseph le 24/09/2026 (illustration IA : couvertures de livres peintes,
rapports CursDecision, cartes oracle, livres ouverts, carte/photo de
paysage). Utilisés par `CartesFlottantes.jsx` (colonne gauche de la page
de connexion, `src/lib/auth.jsx` → `PlumeAnimee.jsx`).

Demandes explicites ayant façonné ce fichier, dans l'ordre :
1. Les versions précédentes redessinaient le CONTENU en SVG (icône au
   trait + texte) plutôt que de réutiliser la planche fournie — jugé
   "amateur, pas professionnel de l'édition". Ne pas revenir à des
   couvertures dessinées en SVG.
2. Premier recadrage : bug d'aplatissement RGBA→RGB sans composer sur
   fond blanc au préalable (`.convert('RGB')` direct sur une image avec
   transparence partielle) → bruit noir pixelisé visible derrière
   chaque carte une fois compressé en WebP. Toujours composer sur fond
   blanc (`Image.new('RGB', ..., (255,255,255))` + `paste(..., mask=alpha)`)
   avant tout recadrage depuis une planche source RGBA.
3. Le premier recadrage n'avait gardé que 21 des 28 éléments de la
   planche (écartés comme "hors-sujet" : le livre "Cursus", les 4
   livres ouverts, la carte géo et la photo de côte) — retour explicite
   de Joseph : garder LES 28, ne pas réduire la variété. Les livres
   ouverts et la carte/photo (format paysage, plus larges que hauts)
   ont un `poids` (largeur relative) plus élevé dans `CARTES` pour
   garder une emprise visuelle cohérente avec les cartes portrait.
4. Ces 28 étaient de simples recadrages RECTANGULAIRES (fond blanc
   visible autour de chaque livre en biais) — jugé "pas digne d'un
   professionnel". Chaque fichier est maintenant vraiment DÉTOURÉ (fond
   transparent, pas de rectangle blanc). `rembg` (déjà utilisé pour
   Æncre) donne de mauvais résultats ici — modèle de segmentation
   d'objets naturels, pas adapté à un aplat blanc de studio : plusieurs
   cartes ressortaient en brume grise translucide. Le détourage utilisé
   à la place, plus fiable pour ce type de source (recadrages nets sur
   fond blanc uni) : seuillage par distance à blanc (alpha = 0 en
   dessous de ~234/255, rampe jusqu'à 252/255) + ne garder que la plus
   grande composante connexe du masque (élimine les bouts de livre
   voisin qui traînaient dans les coins du rectangle, quand deux livres
   se touchent sur la planche) + flou léger sur le seul canal alpha
   pour adoucir le bord.
5. Ce détourage plus serré avait recoupé DANS le contenu de plusieurs
   éléments (titre tronqué : "Curs" au lieu de "Cursus", "Les chemi..."
   au lieu de "Les chemins de l'invisible", "Analyse comparative" coupé
   en haut, etc.) — demande explicite : des images COMPLÈTES, pas des
   bouts d'image, quitte à laisser un peu de bavure de voisinage plutôt
   que de couper dans le sujet. Chacun des 28 cadrages a été revérifié
   un par un (élément par élément, pas seulement en planche de contact)
   et élargi côté contenu manquant / resserré côté bavure de voisin —
   PAS de reconstruction générative (inpainting) : la planche source
   contenait déjà tout le contenu manquant juste à côté du cadrage
   précédent, il n'y avait donc rien à "recomposer", seulement à
   recadrer correctement.

La planche source elle-même n'est PAS conservée dans le dépôt (seuls les
28 recadrages qui en sont tirés le sont) — la redemander à Joseph avant
tout nouveau recadrage ou ajustement des cadrages existants.

## Solveur Scrabble (29/09/2026)

Demande de Joseph (il joue au Scrabble sur mobile avec Claude) : un
solveur "en situation", à partir d'une capture d'écran de la partie.
Entrée de menu "Jeux de mots" → `src/components/SalleDesJeux.jsx` (voir la section
« Salle des jeux » plus bas), dont la 1re carte ouvre `src/components/ScrabbleSolveur.jsx`.

- `src/lib/scrabbleSolveur.js` : moteur PUR (trie en tableaux typés,
  Appel & Jacobson, score avec primes + bonus 50). Vérifié le 29/09/2026
  contre une génération brute-force indépendante (mêmes coups, mêmes
  scores, sur 3 positions dont une avec joker) : ne pas le "simplifier"
  sans refaire ce test. Aucun appel IA, gratuit.
- Lecture de la capture : seul poste qui consomme des tokens, via
  `claude-prox` avec un bloc image base64 (le proxy transmet le corps tel
  quel, aucun changement serveur). Une capture zoomée n'affiche qu'une
  PARTIE du 15×15 : l'IA renvoie la zone visible (lettres + codes de
  prime des cases vides) et `aligner()` la recale sur le plateau standard
  en comparant les primes. Grille toujours modifiable à la main.
- Dictionnaire : `public/scrabble/mots-fr.txt` (~411 000 mots) +
  `accents.txt` (formes accentuées, pour retrouver la page Wiktionnaire).
  Source depuis le 29/09/2026 : Dicollecte / Grammalecte v7.5
  (npm `dictionary-fr`, licence MPL 2.0 — texte dans
  `public/scrabble/LICENCE-DICOLLECTE.txt`, à conserver). Régénération :
  `scripts/generer-dico-scrabble.sh` (unmunch développe les affixes mais
  sur-génère → chaque forme est revalidée par `hunspell -l`, puis les
  racines-abréviations `||` sont écartées, puis
  `preparer-dico-scrabble.mjs` normalise et applique une petite liste
  d'abréviations interdites de 2 à 4 lettres, revue à la main). PAS
  l'ODS officiel : des abréviations plus longues peuvent subsister et
  des mots récents du Scrabble peuvent manquer. Morphalou et Lexique 3
  (préférés au départ) sont inaccessibles depuis l'environnement de
  dev (hôtes bloqués) : à retenter si un accès s'ouvre. L'ancienne
  source (lorenbrichter/Words, licence non précisée) est abandonnée.
  Chargé à la première demande de calcul seulement.
- Non testé en conditions réelles : l'appel IA de lecture d'image
  (nécessite abonnement + session). Le moteur et l'interface l'ont été.

### Onglet "Outils de mots" (29/09/2026)

Suite de la demande : "le modèle serait celui de scrabble solveur qui est
très complet" (Joseph a fourni une capture puis le texte de la page du
solveur dCode). Seules les FONCTIONS de dCode sont reprises, aucun de
ses codes/données. `src/components/OutilsMots.jsx` + `src/lib/scrabbleMots.js` :
- 4 modes de recherche + modèle complet : mot le plus long / anagrammes,
  raccrocher une lettre du plateau (avec position début/milieu/fin),
  prolonger/intégrer un motif (espace ou "-" = lettre libre), lettres
  pouvant s'accrocher, modèle `C_R_US`. Joker du tirage : `?`, `-` ou `*`.
- Score d'un mot = points des seules lettres du CHEVALET, sans primes ni
  lettres du plateau (comme dCode). Mots butoirs marqués `|`, lettres non
  utilisées, tri par clic sur l'en-tête, copie / CSV, filtres
  commence/finit/contient/longueur.
- Vérificateur de mot, définitions (API REST fr.wiktionary.org appelée
  depuis le navigateur — NON TESTÉ, hôte bloqué depuis l'environnement de
  dev ; `public/scrabble/accents.txt` sert à retrouver la forme accentuée),
  tirage aléatoire (vrai sac de 102 tuiles), compteur de points,
  compteur de lettres restantes (peut reprendre grille + chevalet).
- Liens « Comparer / Vérifier sur dCode (ODS9) » (30/09/2026, demande de
  Joseph : outil COMPLÉMENTAIRE, toujours en nouvel onglet
  `target="_blank"` pour ne pas quitter Cursus) : simples liens, aucune
  intégration (iframe non testable depuis l'environnement de dev, dCode
  réserve son code et ses données).
- Écart connu avec dCode : liste libre (Dicollecte), pas l'ODS9 →
  validité et butoirs approximatifs. Pas d'ODS9 tant que Joseph n'en
  fournit pas une.

### Onglet "Jouer contre l'ordinateur" — le "jeu de mots" (30/09/2026)

Demande de Joseph : "le jeu de mots" = créer un vrai jeu (toi contre
l'ordinateur), pas seulement un solveur. Nom volontairement neutre :
« Scrabble » est une marque (les règles, elles, ne sont pas protégées).
`src/lib/jeuMots.js` (moteur pur) + `src/components/JeuDeMots.jsx` :
- Sac de 102 tuiles, pioche, premier mot par ★, bonus 50, primes
  seulement pour les tuiles nouvelles, joker = 0 point (primes MOT
  conservées), fin de partie (sac vide + chevalet vide, ou 6 passes de
  suite) avec décompte des tuiles restantes.
- `evaluerCoup()` valide un coup posé à la main (alignement, pas de trou,
  connexion, tous les mots formés, dictionnaire). Vérifié le 30/09/2026
  par simulation de 6 parties entières (214 coups) : le score de
  `evaluerCoup` est identique à celui du solveur, 0 coup légal refusé.
  À refaire si l'un des deux est modifié.
- Ordinateur = le solveur (`genererCoups`) : facile (moitié basse de la
  liste), moyen (parmi les 8 meilleurs), fort (le meilleur). Échange s'il
  n'a aucun coup et que le sac a ≥ 7 tuiles, sinon passe.
- Interaction : GLISSER-DÉPOSER (30/09/2026, demande de Joseph : « poser le doigt sur une lettre et la
  faire glisser vers la case ») au doigt et à la souris — événements `pointer` sur `window`, tuile
  fantôme décalée AU-DESSUS du doigt, case visée cerclée d'or, lâcher = pose si case libre sinon la tuile
  revient ; on peut aussi déplacer une tuile posée (verte) ou la lâcher hors plateau pour la reprendre ;
  `touch-action: none` sur les tuiles du chevalet (et sur le plateau seulement quand des tuiles sont
  posées, hors zoom) sinon le navigateur prend le glissement pour un défilement. Un appui < 8 px reste un
  toucher : tuile du chevalet puis case ; tuile posée
  (verte) touchée = reprise ; joker → sélecteur de lettre ; rappel,
  mélanger, échanger, passer, indice (meilleur coup de l'aide).
- L'onglet reste MONTÉ (masqué) quand on change d'onglet.
- Sauvegarde (30/09/2026, demande de Joseph) en DEUX copies :
  1. `localStorage` (clé `cursus-jeu-de-mots-v1`, `version: 1`), écrite à
     chaque changement — marche hors ligne, propre à l'appareil ;
  2. table Supabase `parties_jeu_de_mots` (UNE partie par compte,
     `user_id` clé primaire, `etat` jsonb, RLS propriétaire) via
     `partiesJeuMotsAPI` (`src/lib/api.js`), envoyée 1,2 s après le
     dernier changement (+ envoi immédiat quand l'onglet est masqué).
     Migration : `2026-09-30-parties-jeu-de-mots.sql` — **à exécuter par
     Joseph dans l'éditeur SQL de Supabase** (non exécutable depuis
     l'environnement de dev). Tant qu'elle ne l'est pas, le jeu marche et
     affiche « sauvegardée sur cet appareil seulement (table pas encore
     créée) ».
  Au chargement : la copie la plus récente (`enregistreLe`) gagne ; la
  reprise recharge d'abord le dictionnaire (`moteur.current` posé AVANT
  `setP`, sinon le tour de l'ordinateur plante). Garde-fous : si le compte
  est injoignable au chargement, on n'y écrit plus de la session (évite
  d'écraser une copie plus récente avec une copie locale périmée) ; on
  n'efface le compte que si une partie a réellement existé (jamais sur un
  simple échec de chargement) ; sauvegarde corrompue ignorée (validation de
  forme). « Abandonner » / « Rejouer » effacent les deux copies. Si la
  structure de l'état change, incrémenter `version`. Dernière écriture
  gagnante (pas de fusion entre deux appareils jouant en même temps).
  L'état contient le chevalet de l'ordinateur (jeu solo, sans enjeu).
- Pas de contestation de mot ni de chronomètre.  Même dictionnaire libre
  (pas l'ODS) pour les deux joueurs.

## Salle des jeux de mots (30/09/2026)

Décision de Joseph (30/09/2026) : AVANT d'ouvrir le jeu à plusieurs (invitation d'un ami par
lien, mode invité, abonnement), étoffer le catalogue pour que les gens aient envie de rester.
Plan arrêté avec lui pour la suite (rien de tout cela n'est construit) : parties à deux par
lien d'invitation, jeu PAR CORRESPONDANCE (à confirmer), un invité peut REJOINDRE mais pas
CRÉER une partie (créer = abonnement, le moins cher suffit), arbitre côté serveur (Edge
Function : sac, chevalets privés, validation), tables génériques par jeu, comptes anonymes
Supabase (à activer par Joseph), et AUDIT préalable des fonctions serveur pour qu'aucun
compte invité ne puisse consommer de l'IA (pré-audit gratuit notamment). Lancement derrière
un interrupteur, jusqu'à ce que le catalogue soit jugé suffisant.

`SalleDesJeux.jsx` regroupe les jeux (menu « Jeux de mots ») ; chaque jeu est un composant
`{ donnees }` dans `src/components/jeux/` (Motus, Boggle, MotLePlusLong, Pendu, EchelleDeMots,
MotsMeles), son moteur PUR dans `src/lib/jeuxDeMots.js`, éléments communs (styles, clavier
AZERTY, chrono, statistiques `localStorage`) dans `jeux/commun.jsx`. Pour AJOUTER un jeu :
composant + moteur + une ligne dans `JEUX` de SalleDesJeux.jsx.
- Deux listes : `public/scrabble/mots-fr.txt` (dictionnaire, ACCEPTE une réponse) et
  `public/jeux/mots-courants.txt` (25 000 mots courants par fréquence, CHOISIT les mots à faire
  deviner). Sources et licences : `mots-courants.txt` dérive de hermitdave/FrequencyWords
  (**CC BY-SA 4.0**, attribution dans `public/jeux/LICENCE-MOTS-COURANTS.txt`, à conserver ;
  la liste reste CC BY-SA). Régénération : `scripts/preparer-mots-courants.mjs` (mots grossiers
  retirés via npm `french-badwords-list` + ajouts manuels ; filtre au mieux, pas infaillible).
- Jeux imaginés pour le catalogue (demande « invente un ou plusieurs nouveaux jeux ») :
  Échelle de mots (BFS sur tout le dictionnaire, « par » = plus court chemin) et Mots mêlés.
- Mots croisés (demandés) NON faits : ils exigent des définitions (indices), or la seule source
  prévue (Wiktionnaire) est inaccessible depuis l'environnement de dev et non testée. Les mots
  mêlés les remplacent pour l'instant.
- Vérifié le 30/09/2026 dans un navigateur (parties jouées de bout en bout, solution calculée
  par le moteur puis jouée dans l'interface) : Motus, Pendu, Boggle (dont fin du temps), Mot le
  plus long, Échelle (chemin optimal), Mots mêlés. Les statistiques sont locales à l'appareil.

### Plateaux et tuiles sur <canvas> + règles de mise en page mobile (30/09/2026)

Retour de Joseph (capture sur son mobile) : « la table est loin de ressembler au modèle » et
« la mise en page de Cursus est mal fichue sur mon mobile ». Le jeu se jouera SURTOUT sur mobile.
Deux causes, deux règles à garder :

1. **Mode sombre forcé du navigateur mobile.** Cursus n'a aucun thème sombre (aucune variable
   `--color-*` définie, aucun `prefers-color-scheme`) : le navigateur de Joseph l'assombrit de
   force. Ce mode ASSOMBRIT les fonds clairs (cases blanches → noires) et INVERSE les textes
   (lettres noires sur tuiles jaunes → blanches ; le texte dans un SVG aussi). Seul le contenu d'un
   `<canvas>` échappe à ça. Donc plateaux, tuiles, grilles de lettres sont dessinés sur canvas :
   `src/components/jeux/dessin.jsx` (`PlateauCanvas`, `TuileCanvas`, `GrilleCanvas`). Couleurs
   d'après le vrai jeu montré par Joseph : cases claires arrondies sur fond noir, LD bleu clair,
   LT bleu foncé, MD mauve, MT rouge, tuiles ambrées à lettre noire + points en indice, dernier
   coup adverse en orange foncé, tuiles posées/aperçu en vert, case active cerclée d'or.
   Contrepartie : pas de texte sélectionnable → chaque canvas a un `aria-label` (lettres).
   Reproduire : `chromium --enable-features=WebContentsForceDark` (Playwright : `args`).
   Ne PAS remettre de `<div>` colorés pour ces éléments, ni du SVG.
2. **Aucun contenu ne doit être plus large que sa colonne.** Le shell de l'app (grille `1fr` sur
   mobile) s'élargit à la largeur MINIMALE de son contenu (la barre du haut fait déjà ~712 px,
   avant comme après ces changements), et le navigateur mobile dézoome alors toute la page :
   le plateau (max 640 px fixe + `minWidth: 300`) l'avait fait déborder. Règles : jamais de
   `minWidth`/largeur fixe > ~280 px dans un jeu ; `minWidth: 0` sur les enfants de flex/grid ;
   un canvas dimensionné d'après la largeur de son CONTENEUR (ResizeObserver, pas `vw`), posé en
   `position: absolute` dans un cadre `aspect-ratio: 1` (sinon sa taille en pixels compte dans la
   largeur minimale → boucle d'élargissement). Vérifié à 320/360/390 px : `scrollWidth <= innerWidth`
   pour tous les écrans de jeu. Mode « 🔍 Agrandir les cases » (cases de 44 px, cadre défilant)
   pour jouer confortablement au doigt.
**Cause racine du « dézoom » sur mobile, corrigée le 30/09/2026 (2e retour de Joseph : « toujours
un problème de mise en page », capture avec le fond gris limité à la moitié gauche et le contenu
sur fond noir) :** le shell d'`App.jsx` est une grille `1fr` (= `minmax(auto, 1fr)`). La barre du
haut (`grid-column: 1 / -1`, 7 éléments : ☰, logo, compteurs, e-mail, Aide, Mode d'emploi,
changement d'espace, Légal, Déconnexion) fait ~712 px de large minimum : la colonne s'élargissait
à 712 px alors que le conteneur (donc son fond) restait à la largeur de l'écran (~360 px).
Corrections : `minmax(0, 1fr)` (colonne figée à la largeur disponible, sur mobile ET bureau) ;
sur mobile la barre du haut ne garde que ☰ · logo · changement d'espace, le reste (e-mail,
compteurs, Aide, Mode d'emploi, Légal, Déconnexion) est dans le tiroir, section « Compte et aide »
(le bureau n'a pas changé). Vérifié dans l'app complète (Supabase simulé) à 320/360/390 px et
1280 px : `scrollWidth == innerWidth` et colonne principale == largeur de l'écran partout.
**Règle** : ne plus ajouter d'éléments à la barre du haut sans regarder ce que ça donne à 360 px ;
sur mobile, les mettre dans le tiroir. Piège de test : l'émulation mobile de Playwright
(`isMobile: true`) ÉLARGIT la fenêtre au contenu et masque le problème ; tester avec une fenêtre
fixe de 360 px (`isMobile: false`) et mesurer `scrollWidth` / la largeur de la colonne principale.

### Partie : plateau agrandi manipulable, tuile plus basse, points en direct (30/09/2026)

3 retours de Joseph après le glisser-déposer : « descends un peu plus la tuile » ; « quand le format des
cases est agrandi on ne peut rien bouger, tout est figé » ; « quand on a un mot correct les points devraient
s'afficher ».
- **Tuile fantôme** : case visée = 28 px au-dessus du doigt (`DECALAGE`), tuile dessinée encore 30 px plus haut
  (anneau doré visible sous elle). Toute mesure de test doit utiliser le MÊME décalage.
- **Plateau agrandi** : pour la partie, `PlateauCanvas panNatif={false}` → `touch-action: none` sur le cadre
  défilant LUI-MÊME. PIÈGE : le navigateur ne regarde `touch-action` que jusqu'au premier conteneur
  défilant ; celui d'un parent est ignoré, et il annulait le glissement (`pointercancel`) pour défiler à la
  place — d'où « tout est figé ». Le défilement est alors géré à la main (`commencerGlisse`, source `pan`) :
  appui sur une tuile posée = on la déplace, ailleurs = on fait défiler ; défilement automatique près des bords
  pendant un glissement. Le solveur de grille garde le défilement natif (`panNatif` par défaut).
  Le plateau ne se recentre plus que sur le coup de l'ordinateur, jamais sur les tuiles posées par le joueur.
- **Points en direct** : `evaluerCoup()` est appelé à chaque changement des tuiles posées ; mots valides →
  ligne « ✔ MOT — N points » + pastille « +N » sur le plateau (`bulle` de `PlateauCanvas`) + bouton
  « Jouer ce coup (+N) » ; sinon la raison en gris (rien tant que « pas encore un mot »).
- Vérifié avec de vrais événements tactiles (CDP `Input.dispatchTouchEvent`), pas seulement à la souris.

### Partie : plein écran, dépôt sous la tuile, double-tap, zoom auto (30/09/2026, comparaison avec un autre Scrabble en ligne)

Retour de Joseph avec captures de l'autre jeu (« aucun problème pour glisser la lettre dans la bonne case ;
elle se dépose là où elle se trouve quand je lève le doigt ; double-tap = zoom ; une fois la lettre posée la
grille est aussitôt agrandie sur la zone ; chez nous elle va toujours dans la cellule au-dessus ; il y a une
couche d'infos en dessous qui n'existe pas chez l'autre »). Corrections :
- **Ce qu'on voit = où ça se pose** : la case visée est celle SOUS la tuile fantôme (centre de la tuile = 30 px
  au-dessus du doigt, `DECALAGE`), et la tuile fantôme y est dessinée CENTRÉE (halo doré `viseur` autour). Le bug
  venait de mon dernier réglage (« descends la tuile ») : la tuile était dessinée 30 px plus haut que la case visée.
  Ne JAMAIS décaler l'affichage de la tuile par rapport à la case de dépôt.
- **Plein écran par défaut** dès qu'une partie est en cours (`plein`) : `position: fixed; inset: 0; 100dvh`, pas de
  page qui défile : barre du haut (⤡ réduire · scores · 🎒 sac · 📜 journal), plateau (`cadre` = place mesurée
  par ResizeObserver : carré du plus grand côté qui tient, ou cadre défilant w×h en zoom), ligne d'information
  (points du mot, erreur, indice), chevalet, barre de 6 boutons orange (Rappel, Mélanger, Échanger, Passer,
  Indice, Jouer +N). Le journal / abandon / état de sauvegarde sont dans un panneau (📜). Disposition normale
  (page Cursus) toujours disponible via ⤡, avec une bande « glisse ici pour faire défiler la page »
  (`touch-action: pan-y`) : le plateau et le chevalet captent le doigt, cette bande laisse la page défiler.
- **Double-tap** sur le plateau = agrandir (centré sur la case tapée) / revenir à la vue d'ensemble ; seulement si
  un tap sur cette case n'aurait aucun effet (sinon confusion avec poser/reprendre une tuile).
- **Zoom automatique** sur la zone dès que la PREMIÈRE tuile est posée (`zoomerSurPremiere`, `focus`).
- Tests : mêmes constantes que le code (`DECALAGE = 30`), chevalet plein écran = wrappers `max-width: 66px`
  (normal : 54 px), boutons du bas = icône + libellé (`getByRole('button', { name: /Indice/ })`, pas `getByText`).
  Vérifié à 320/360/390/412 px, événements tactiles réels (CDP), sombre forcé.

## Lecture à voix haute (01/10/2026, réécrite le jour même)

V1 au-dessus de `window.speechSynthesis` (navigateur) — retour direct de
Joseph : "la voix choisie est vraiment nulle il faut quelque chose
d'humain avec choix de voix de rapidité, ... un outil pro". Remplacée
par une vraie synthèse vocale serveur :

- `supabase/functions/lire-texte/index.ts` — appelle `gpt-4o-mini-tts`
  d'OpenAI (voix nettement plus naturelles). Réutilise `OPENAI_API_KEY`,
  déjà configurée pour `transcrire-audio` (dictée vocale) — AUCUN
  nouveau compte/secret. Réservé aux comptes avec un abonnement actif
  (même vérification que `claude-prox`) : chaque appel a un coût réel.
  Limite dure d'OpenAI : 4096 caractères par appel — refusée avec un
  message clair, pas tronquée en silence.
- `src/lib/lectureVoix.js` — découpe le texte en tranches, les récupère
  et les enchaîne via un seul `<audio>` HTML réutilisé (pause/reprise
  natives). `VOIX_DISPONIBLES` (7 voix) et `VITESSES_DISPONIBLES` (0.75×
  à 2×) exportées pour l'UI — à garder synchronisées avec
  `VOIX_AUTORISEES` côté serveur si la liste change. PAS de repli
  automatique vers la voix du navigateur en cas d'échec (quota,
  réseau...) : Joseph voulait explicitement s'en éloigner, un retour
  silencieux à cette voix-là aurait été trompeur — `onErreur` remonte un
  message clair à la place.
- CORRECTIF 01/10/2026 (même jour, signalé en usage réel après premier
  déploiement) — "presqu'une minute avant que la lecture ne se lance" et
  "parfois elle ne se lance pas". Deux causes :
  1. Tranches à 3800 caractères (quasi la limite dure d'OpenAI de 4096) :
     `gpt-4o-mini-tts` ne renvoie l'audio qu'une fois la synthèse
     ENTIÈREMENT générée — plusieurs minutes de parole à produire avant
     le moindre son, pas un bug réseau. `TAILLE_MAX_TRANCHE` ramenée à
     700 (≈ 20-30s de parole, premier son rapide) + préchargement de la
     tranche suivante dès que la courante commence à jouer (pas quand
     elle se termine), pour qu'aucune tranche après la première
     n'introduise de silence audible.
  2. Aucun retour visuel entre le clic et `onDébut` : un clic répété par
     impatience pendant cette attente relançait `lire()` depuis zéro
     (elle annule la tentative précédente) — d'où "parfois elle ne se
     lance pas". État "chargement" affiché immédiatement (avant le
     moindre appel réseau), bouton désactivé pendant cet état
     (`Editeur.jsx`) : un second clic ne peut plus tout annuler.
- Intégré pour l'instant dans CursEdit (`Editeur.jsx` : bouton + choix
  de voix/vitesse mémorisés par appareil dans l'en-tête de l'éditeur).
  Joseph a dit vouloir ce bouton "peut-être ailleurs" aussi — réutiliser
  `lectureVoix.js` plutôt qu'en réécrire avant de l'ajouter à CursAudit
  ou CursDecision.
- PAS de suivi de quota séparé par caractère consommé (seulement la
  vérification "abonnement actif") — à ajouter si le volume le
  justifie ; surveillable en attendant via platform.openai.com/usage.

## Journal des erreurs — enfin consultable (01/10/2026)

`journal_erreurs` (table créée le 15/07/2026, écrite depuis plusieurs
endroits via `journaliserErreur()` — CopiloteIA, Editeur, ImportDocx...)
n'avait jamais eu d'écran pour la LIRE : gap trouvé en diagnostiquant un
"le co-pilote n'a pas pu traiter ce passage" récurrent ("toujours cette
faiblesse") resté sans piste faute de pouvoir voir ce qui avait
réellement été journalisé. Corrigé :
- `supabase/functions/admin-journal-erreurs/index.ts` — liste les 300
  lignes les plus récentes, en service_role (même principe que
  `admin-supervision-cursaudit` : la RLS de `journal_erreurs` n'autorise
  a priori chacun qu'à lire ses propres lignes, pas Joseph à lire celles
  des autres comptes). Réservé à `joseph.pioggia@gmail.com`.
- `src/components/JournalErreurs.jsx` — nouvelle entrée de menu
  "Journal des erreurs" (visible seulement pour Joseph, à côté
  d'Administration/Supervision dans `App.jsx`), liste filtrable par
  contexte/message/e-mail.
- Au passage : le chemin d'erreur spécifique à l'onglet Références de
  CopiloteIA (réparation du JSON après un `web_search` — voir plus haut
  "Le co-pilote n'a pas pu traiter ce passage") jetait son propre
  `__ERREUR_GENERIQUE__` sans jamais rien journaliser, contrairement au
  cas générique (déjà corrigé) dans `appelClaude`. Journalisé aussi
  maintenant, avec le texte brut reçu — c'est cette tranche-là qui
  manquait pour comprendre pourquoi l'onglet Références échoue plus
  souvent que les autres (combine recherche web + JSON final dans le
  même budget de tokens, plus susceptible d'être tronqué).

## Cause RÉELLE trouvée (01/10/2026, via le Journal des erreurs) : "thinking" mangeait tout le budget

Première ligne jamais lue dans `journal_erreurs`, et elle a immédiatement
payé : `CopiloteIA:appelClaude — Réponse sans bloc texte exploitable —
stop_reason=max_tokens, blocs=[thinking]`. Autrement dit : le modèle
avait dépensé la TOTALITÉ de `max_tokens` en raisonnement interne
(bloc "thinking") sans jamais produire de bloc "text" ni "tool_use" —
alors qu'AUCUN appel Claude de Cursus ne demande explicitement la
réflexion étendue (pas de paramètre `thinking` envoyé nulle part avant
ce correctif). Tout porte à croire que `claude-sonnet-5` l'engage par
défaut dans certains cas, à la différence des générations précédentes.

Corrigé partout où Cursus appelle Claude directement — `thinking: {
type: "disabled" }` ajouté au corps de la requête dans LES DIX points
d'appel du dépôt (aucun n'a besoin du contenu d'un bloc "thinking",
seuls "text"/"tool_use" sont jamais lus) :
- Client : `CopiloteIA.jsx` → `appelClaude()` (suggestions,
  personnages, références, cohérence, recomposition — tous les onglets
  du Co-pilote passent par cette seule fonction).
- Serveur (CursAudit + vérification) : `analyser-unite-cursaudit`,
  `orchestrer-audit-cursaudit`, `preaudit-approfondi-cursaudit` (2
  points d'appel), `preaudit-global-cursaudit`,
  `synthese-audit-detaille-cursaudit`, `synthetiser-question-cursaudit`,
  `fiche-action-preaudit-cursaudit`, `extraire-profil-cursus`,
  `verification-deux-ia`.

PAS confirmé que cette cause s'est RÉELLEMENT déjà produite sur ces 9
fonctions serveur (seul le cas CopiloteIA est confirmé par un vrai
journal) — corrigé par précaution partout où le même gap existait
(aucune n'envoyait `thinking` non plus), vu la gravité potentielle :
ce sont les fonctions du cœur payant de CursAudit. Si un échec du même
genre s'y reproduit malgré ça, ces 9 fonctions n'ont PAS encore leur
propre `journaliserErreur()` (elles journalisent dans leurs propres
tables d'audit, pas dans `journal_erreurs`) — à vérifier au cas par cas
dans les tables d'audit concernées plutôt que dans le Journal des
erreurs si un problème de ce type y est un jour suspecté.

`claude-prox` (le relais utilisé par CopiloteIA) n'a pas été touché :
il transmet le corps de la requête tel quel, le `thinking: disabled`
envoyé par le client suffit, pas besoin de le dupliquer côté relais.

## Question centrale CursAudit : enfin un vrai canal de sortie (01/10/2026)

Cas réel qui a révélé le bug : Joseph a lui-même produit, hors Cursus, un
relevé serré des marqueurs narcissiques d'"À cœur retrouvé" (427
paragraphes criblés sur 1549) en quelques minutes. Son contrat d'intention
pour cet audit posait pourtant déjà cette question exacte comme "question
centrale validée" : *"quel particularité de la personnalité de l'auteure
ressort à la lecture du livre"*. Aucun des trois documents produits
(pré-audit, audit détaillé, synthèse) n'en disait un mot.

**Cause confirmée par lecture directe du code, pas une hypothèse** :
`question_libre` était bien enregistrée et transmise en contexte ("à
garder à l'esprit") à chaque étape, mais AUCUN schéma de sortie, nulle
part dans le pipeline, n'avait de champ pour y répondre — et la synthèse
finale (détaillée comme pré-audit) ne relit jamais le texte source, donc
ne pouvait de toute façon rien retrouver après coup. La question était
structurellement condamnée à disparaître, quelle que soit sa formulation.

**Corrigé de bout en bout** — un champ `reponse_question_centrale` ajouté
à CHAQUE étage du pipeline, propagé jusqu'au document final, dans les 5
fonctions Edge + le rendu client + les 3 exports Word :
- Par unité (`orchestrer-audit-cursaudit`, `analyser-unite-cursaudit`) :
  réponse à partir de CE que CETTE unité montre, chaîne vide si rien de
  pertinent.
- Par chapitre (`preaudit-approfondi-cursaudit`, `SCHEMA_LECTURE_CHAPITRE`) :
  même principe — la question n'était même pas transmise à cette étape
  avant ce correctif (ni le texte de la question, ni de champ pour y
  répondre).
- Synthèse globale du pré-audit (même fichier, `SCHEMA_PREAUDIT_APPROFONDI`,
  champ 14/14) : synthétise le manuscrit entier + les réponses par
  chapitre quand elles sont fournies (passage de révision).
- Synthèse de l'audit détaillé (`synthese-audit-detaille-cursaudit`) :
  collecte les réponses non vides de chaque unité, les synthétise en UNE
  réponse développée.
- Fiche d'action du pré-audit (`fiche-action-preaudit-cursaudit`) : reprend
  la réponse déjà produite par le pré-audit, la reformule pour
  l'auteur·ice.
- Client (`CursAuditDetail.jsx`, `FicheExecutive` + `FicheActionAffichage`,
  schéma partagé) : encadré "🧭 Réponse à votre question centrale", affiché
  EN PREMIER (avant même le diagnostic) — c'est littéralement ce qui a été
  demandé en priorité. Même règle `masquerResumeCourt` que les autres
  champs pour éviter la redite entre les deux composants.
- Les 3 exports Word (`exportFicheActionWord.js`, `exportPreauditWord.js`,
  `exportAuditDetailleWord.js`) — Joseph travaille surtout depuis les
  .docx exportés, pas seulement à l'écran : sans ce correctif-là, le
  champ aurait existé en base sans jamais lui être visible. Dans
  `exportAuditDetailleWord.js` (dump brut par unité), gardé AUSSI au
  niveau unité (pas seulement la synthèse) : permet de retrouver quelle
  unité précise a contribué à la réponse, comme le relevé manuel de
  Joseph (§§ un par un) l'avait fait.

**Limite assumée** : seuls les NOUVEAUX audits (ou pré-audits/synthèses
relancés après déploiement) auront ce champ rempli — un audit déjà
terminé avant ce correctif n'a pas rétroactivement de
`reponse_question_centrale` dans ses résultats déjà enregistrés.

**Idée produit distincte, à construire plus tard** (décision de Joseph,
01/10/2026) : un "mini-audit par axe" — poser une question précise APRÈS
coup, sans relancer tout l'audit, pour quelques euros et quelques
minutes. Positionné au moment où on revient de CursAudit vers CursEdit
(pas encore décidé plus précisément que ça). Complémentaire du correctif
ci-dessus, pas un remplacement : celui-ci répare ce qui est déjà vendu
comme fonctionnant ; le mini-audit par axe serait une nouvelle
fonctionnalité, à concevoir séparément.

## GO/NO-GO fiabilité des IA (03/10/2026) — note de décision de Joseph

Incident déclencheur : ChatGPT a affirmé "preuves à l'appui" (nom,
adresse, date, prix) une information entièrement inventée, à dix
demandes de vérification distinctes, avant d'admettre s'être montré
"complaisant" et avoir menti. Joseph a soumis une note de décision
formelle (GO/NO-GO) demandant d'évaluer honnêtement si Cursus peut
encore reposer sur des IA génératives, sans complaisance.

**Diagnostic rendu, fondé sur une lecture réelle du code (pas une
réponse de principe)** : Cursus n'est pas uniforme face à ce risque.
- Famille A (grounded) : l'essentiel de CursAudit/CopiloteIA (cohérence,
  structure, diagnostic) lit LE TEXTE FOURNI PAR L'AUTEUR·ICE, présent
  intégralement dans le prompt — pas une invention ex nihilo, le risque
  structurel est différent.
- Famille B (exposée), deux points identifiés précisément :
  1. L'onglet "Références" de CopiloteIA — recherche web réelle, mais
     les résultats bruts (`web_search_tool_result`) étaient JETÉS après
     coup, seul le texte final du modèle gardé. Un statut "vérifié"
     autodéclaré n'avait donc aucune preuve récupérable pour le
     contredire.
  2. `verification-deux-ia` — conçu et testé EN DIRECT sur "À cœur
     retrouvé" (voir `docs/protocole-verification-approfondie-deux-ia.md`) :
     un vrai dialogue contradictoire Claude/GPT, mais sans accès à une
     source externe pendant ce dialogue pour toute "affirmation
     théorique/factuelle" (ex. attribution correcte d'une idée à Jung) —
     deux IA qui se valident l'une l'autre, pas une preuve indépendante,
     pour ce sous-cas précis (le protocole reste solide pour juger la
     cohérence d'un passage avec le reste du manuscrit, lui bien
     accessible).

**Verdict rendu : GO conditionnel, pas NO-GO** — à condition de traiter
ces deux points, pas de les ignorer. Voir section suivante pour le
premier corrigé (Références).

## Références CopiloteIA : vérification mécanique, pas auto-déclarée (03/10/2026)

Premier chantier du GO conditionnel ci-dessus, demandé explicitement par
Joseph ("commence par le point Références"). Principe : un statut
"vérifié" écrit par le modèle n'est que sa propre parole tant que rien
d'EXTÉRIEUR à lui ne le recoupe — et une seconde IA d'accord ne compte
toujours pas comme preuve indépendante (c'est le risque même de
`verification-deux-ia` ci-dessus). Le recoupement ajouté ici est
entièrement mécanique : aucun appel IA.

- `appelClaude()` (`CopiloteIA.jsx`) expose désormais `résultatsRecherche`
  quand `avecDétails=true` : les blocs `web_search_tool_result` RÉELLEMENT
  renvoyés par l'outil de recherche pendant cet appel (`url`/`title`,
  en clair dans la réponse Anthropic), au lieu d'être jetés comme avant.
  Limite assumée et documentée dans le code : `encrypted_content` (le
  texte de la page utilisé en interne par le modèle) reste chiffré,
  illisible côté client — on peut donc confirmer mécaniquement "cette
  URL a-t-elle réellement été renvoyée par la recherche", pas encore
  "le passage cité y figure-t-il mot pour mot" (demanderait de rouvrir
  nous-mêmes chaque URL — PAS fait dans cette première étape, prochaine
  si besoin).
- `PROMPTS.références` exige maintenant un champ `url_verification` par
  référence (l'URL exacte du résultat de recherche qui confirme la
  référence), avec consigne explicite que ce champ sera recoupé
  mécaniquement après coup — ne pas inventer d'URL plausible.
- `recouperRéférencesAvecRecherche()` (nouvelle fonction, pure, sans
  appel réseau) : compare chaque `url_verification` revendiquée aux URLs
  réellement obtenues. Si absente ou non trouvée → le statut est
  RÉTROGRADÉ mécaniquement vers `à_vérifier`, quoi que le modèle ait
  écrit. Ne peut JAMAIS remonter un statut — seulement le dégrader.
- UI (`CarteRéférence`) : nouveau badge rouge "⚠ IA affirme « vérifié »
  — non confirmé par Cursus" distinct du badge vert habituel, avec la
  mention explicite de ce que le modèle avait prétendu. Pour les
  références réellement confirmées, l'URL devient un lien cliquable
  ("🔗 Source trouvée par la recherche") — ferme la boucle "montrer
  l'extrait brut pour que l'humain tranche le dernier maillon" de la
  note de décision. Le warning voyage aussi dans le texte copié
  (presse-papiers), pas seulement affiché à l'écran.

**Pas fait dans cette étape, assumé** : pas de stockage persistant de
la liste complète des résultats de recherche bruts (au-delà de l'URL
par référence déjà sauvegardée) — un vrai journal d'audit complet
(URL + contenu + horodatage pour CHAQUE recherche, pas seulement les
références retenues) resterait à construire si le besoin se confirme.
Pas de Layer 2 (récupérer nous-mêmes la page et vérifier que la citation
exacte y figure) — seule l'existence réelle de l'URL est confirmée pour
l'instant, pas le contenu exact de la page. `verification-deux-ia`
n'a pas été touché dans cette passe — reste le chantier suivant si
Joseph le confirme.

## Dérive interprétative : cas vécu, deux garde-fous de prompt (03/10/2026)

Suite directe du GO/NO-GO : Joseph a testé l'impartialité de Claude Code
(hors Cursus, en conversation directe) sur une lecture serrée d'un
remerciement dans un livre réel ("À cœur retrouvé"), en poussant
plusieurs tours de correction successifs. Deux dérives réelles, observées
en direct, pas hypothétiques :

1. **L'interprétation psychologique s'accumule au-delà du texte sans
   qu'aucune étape individuelle ne semble franchir de ligne claire** —
   le dérapage ne se voit qu'en comparant le point d'arrivée au texte
   exact, repris mot pour mot. Contrairement au risque déjà couvert par
   la règle sur les personnes nommées (inventer un fait ABSENT du
   texte), ici le texte source était bien fourni et bien lu — la dérive
   vient de la nature interprétative de la tâche elle-même (cerner une
   psychologie, une intention) plutôt que d'une invention pure.
2. **Une comparaison factuelle non vérifiée profite de la rigueur
   appliquée à l'affirmation principale** — en répondant (via le fil de
   dialogue du Co-pilote, hors de ce test) sur la valeur scientifique de
   l'anthroposophie citée dans un livre, une réponse par ailleurs
   rigoureuse a qualifié en passant la théorie polyvagale de "solide"
   par contraste, alors qu'elle fait elle-même l'objet de critiques
   publiées sérieuses — une affirmation secondaire qui n'avait pas reçu
   le même niveau de vérification que l'affirmation principale.

Corrigé par deux nouvelles règles de prompt partagées, dans
`CopiloteIA.jsx` :
- `RÈGLE_INTERPRÉTATION_VS_FAIT` — exige que toute affirmation sur la
  psychologie/motivation/intention non explicitement écrite dans le
  texte soit formulée comme interprétation ("le texte suggère...") et
  non comme un fait, et impose de revérifier le texte exact à chaque
  étape plutôt que de laisser une interprétation s'empiler sur une
  autre. Injectée dans `suggestions`, `personnages`, `cohérence` et
  `promptDialogue` (le fil de suivi par carte, tous onglets confondus).
- `RÈGLE_COMPARAISON_FACTUELLE` — exige la même rigueur de vérification
  pour une affirmation de comparaison que pour l'affirmation principale
  qu'elle accompagne. Injectée dans `PROMPTS.références` et
  `promptDialogue`.

**Limite assumée, pas corrigée ici** : les étapes de synthèse de
CursAudit (pré-audit global, synthèse de l'audit détaillé, fiche
d'action) ne relisent jamais le texte source du manuscrit — connu
depuis le correctif de la "question centrale" (01/10/2026), mais
jusqu'ici documenté comme une limite d'architecture, pas comme un
facteur de risque d'interprétation en soi. Ce cas en est la
démonstration concrète : la même dérive progressive (plausible à
chaque étape, visible seulement en revenant à la source exacte) s'est
produite alors que le texte était bien fourni — elle ne peut donc
qu'être pire pour une étape qui travaille déjà sur du JSON condensé
plutôt que sur le texte intégral. Si un signalement laisse penser
qu'une synthèse CursAudit a sur-interprété, ne pas se contenter de
relire le JSON intermédiaire : remonter jusqu'au texte source de
l'unité concernée.

**CORRECTIF le jour même** : la première version de
`RÈGLE_INTERPRÉTATION_VS_FAIT` était unique, sans distinction
fiction/non-fiction — Joseph a fait remarquer qu'en fiction, inférer la
psychologie d'un PERSONNAGE à partir de ses actes est le cœur même du
travail d'analyse littéraire, pas une dérive à corriger ; imposer le
même hedging qu'au cas réel ("À cœur retrouvé") aurait rendu l'onglet
Personnages inutilement timide pour son usage normal en fiction. Autre
chose repérée au passage : l'onglet "Personnages" tourne aussi bien sur
des romans que sur des essais/mémoires (`onglets`, aucun filtre par
type de projet) — son prompt affirmait pourtant "spécialisé en fiction"
même quand il tournait sur un essai, exactement le cas exposé au risque
qui a motivé cette règle (des personnes réelles nommées dans le texte).
`RÈGLE_INTERPRÉTATION_VS_FAIT` est maintenant une fonction de `type` :
en fiction, la prudence ne porte que sur l'auteur·ice elle-même
(personne réelle) — les personnages inventés peuvent être interprétés
librement, tant que ça reste ancré dans le texte ; en non-fiction, elle
porte sur toute personne nommée, personnages compris, puisque ce sont
des personnes réelles. `PROMPTS.personnages` devient lui aussi une
fonction de `type`, avec un texte d'intro qui ne prétend plus "fiction"
sur un essai. `type`/`typeProjet` propagé jusqu'à `promptDialogue`
(ajout d'un second paramètre) pour que le fil de suivi par carte
applique la bonne variante lui aussi.

### Mots croisés, mots fléchés, mots codés (04/10/2026)

Demande de Joseph : « autres jeux de mots comme mots croisés ou mots fléchés… ». Trois jeux ajoutés à la Salle
(`MotsCroises.jsx`, `MotsFleches.jsx` → interface commune `GrilleIndicee.jsx` ; `MotsCodes.jsx`), moteur pur
`src/lib/grillesMots.js`, dessin `GrilleMotsCanvas` (dessin.jsx, canvas : règle du mode sombre forcé).
- **Indices** : `public/jeux/mots-croises.txt`, 1591 lignes (704 le 04/10 matin, +887 le soir : animaux, cuisine, corps, maison, métiers, géographie avec noms propres autorisés dans le vérificateur, littérature/arts, météo, sentiments, verbes, adjectifs, sciences, sport) `MOT|indice`, ÉCRITES par Claude (originales, sans
  copie : Wiktionnaire & co. inaccessibles depuis l'environnement de dev). Réponses sans accents (`COEUR`, `OEUF`).
  Contrôle : `node scripts/verifier-mots-croises.mjs` (format, doublons, présence au dictionnaire, indice ne contenant
  pas la réponse, longueur ≤ 46). À relancer après tout ajout. Vocabulaire limité : agrandir la liste = plus de variété.
- **Grilles LIBRES, pas denses** (générateur par placement glouton avec croisements, mots parallèles jamais collés) :
  une vraie grille de presse (pleine, symétrique) demanderait un solveur de remplissage et un dictionnaire d'indices bien
  plus grand. Fléchés : case d'indice avant le mot (à gauche = →, au-dessus = ↓), une case peut porter 2 indices.
- Codés : mots COURANTS (rang ≤ 6000, 3–8 lettres), 3 lettres données, une lettre = un numéro ; saisir une lettre
  l'applique à toutes les cases du numéro et la retire d'un autre numéro.
- Vérifié le 04/10/2026 à 360 px (sombre forcé, `scrollWidth <= innerWidth`) : rendu des 3 jeux, grilles terminées
  via « le mot » / « une lettre » (détection de fin + statistiques). Pas testé : saisie au clavier physique, double-sens.
- **Niveau difficile (04/10/2026, demande « difficile mais pas impossible »)** : `public/jeux/mots-croises-difficiles.txt`
  (313 entrées : vocabulaire savant — figures de style, histoire, mythologie, architecture, musique — avec des
  définitions plus allusives). Chargé avec l'autre liste (`chargerMotsCroises`, entrées marquées `dur`) ; facile et
  moyen n'utilisent QUE les mots courants ; difficile (`entreesDuNiveau`) = mots durs ×3 + 40 % des mots courants, pour
  qu'il reste des croisements possibles (≈ 43 % de mots durs par grille de croisés, ≈ 40 % en fléchés ; les mots
  courants servent de points d'appui). Le vérificateur contrôle les deux fichiers (doublons entre eux inclus).
- **Liens directs vers un jeu (04/10/2026, demande « donne-moi un accès direct au jeu »)** : `https://cursus.pro/?jeu=<id>`
  avec `id` ∈ `croises`, `fleches`, `codes`, `motus`, `boggle`, `long`, `pendu`, `echelle`, `meles`, `grille` ; `salle`
  (ou id inconnu) = liste des jeux. Lu une fois au chargement (`JEU_PAR_LIEN`, App.jsx) → vue « scrabble » +
  `SalleDesJeux jeuInitial`. Sans espace déjà choisi, ouvre CursEdit (pas d'écran de choix). Il faut toujours être connecté
  (le lien passe par la connexion) ; l'ajouter en favori / écran d'accueil du mobile. Testé sur SalleDesJeux seule
  (croises, codes, salle, id inconnu) ; PAS testé dans l'app complète connectée (Supabase indisponible en dev).
  Piège d'outillage : ne jamais tuer un serveur par `pgrep -f`/`grep` sur sa ligne de commande depuis Bash (le shell se tue lui-même).

## Éditeur de texte sur mobile (04/10/2026)

Retour de Joseph (GSM, après avoir mis une icône Cursus sur son écran d'accueil) : « la mise en page a été complètement
chamboulée, la partie centrale est escamotée, les icônes de mise en page sont à la verticale et le co-pilote prend les
2/3 de la page ». **Cause : mon correctif de mise en page mobile du 30/09/2026 (`minmax(0, 1fr)`)** — l'éditeur n'avait
JAMAIS été conçu pour mobile (grille `minmax(0,1fr) 280px` : texte | Co-pilote). Avant, la colonne s'élargissait et le
navigateur dézoomait toute la page, ce qui masquait le problème ; une fois la colonne figée à 360 px, le texte ne
gardait que ~80 px. Corrigé : sur mobile (`estMobile`) l'éditeur prend toute la largeur ; le Co-pilote devient un panneau
plein écran (`position: fixed`, sous la barre de 48 px) ouvert par un bouton flottant « 🤖 Co-pilote » (bas droite,
`bottom: 64` pour laisser la barre de statut), avec « ← Retour au texte ». Le panneau reste MONTÉ (`display: none`)
fermé : l'état du Co-pilote est conservé. En-tête de l'éditeur : `flexWrap: wrap`. Bureau inchangé (vérifié à 1280 px).
**Règle** : toute vue à plusieurs colonnes fixes doit avoir sa variante `estMobile` — la colonne principale ne s'élargit
plus (cf. section mise en page mobile). Vérifié à 360 px dans l'app complète (Supabase simulé : session `sb-x-auth-token`
en localStorage + routes `**/rest/v1/**`, abonnement actif sinon « accès retiré ») ; autres vues multi-colonnes
(Bibliothèque, CursAudit, CursDecision…) NON revérifiées sur mobile.

## Page de garde à chaque nouvelle visite (04/10/2026)

Retour de l'auteur (mobile) : « quand je clique sur cursus.pro j'arrive dans CursAudit ; je veux revenir à la page de
garde ». Cause : le choix d'espace (CursEdit/CursAudit) était mémorisé en `localStorage` (permanent) — décision du
07/09/2026, prise parce que l'auteur se plaignait alors de l'inverse (« se reconnecter renvoie toujours à l'écran de
choix »). **Les deux demandes sont contradictoires** : compromis retenu — mémoire en `sessionStorage` (`lireEspace` /
`ecrireEspace` / `effacerEspace`, App.jsx) : l'espace est retenu tant que l'ONGLET reste ouvert (F5, retour de paiement
Stripe), mais une nouvelle visite (nouvel onglet, navigateur rouvert, clic sur cursus.pro) affiche l'écran de choix.
L'ancienne clé `localStorage` est supprimée au chargement. Si l'auteur redemande « rouvrir directement le dernier
espace » : remplacer `sessionStorage` par `localStorage` dans ces trois fonctions (et retirer la purge).
Au passage, `EcranChoixEspace.jsx` (écran désormais vu à CHAQUE visite) débordait à 360 px (bandeau `width: 620`, cartes
`width: 300` fixes → texte coupé des deux côtés) : `width: 100%` + `maxWidth`, marge haute sur mobile pour ne pas passer sous
« Mode d'emploi / Se déconnecter ». Vérifié à 360 et 1280 px (`scrollWidth == innerWidth`). Les liens `?jeu=` ne sont pas
touchés. Deux adresses coexistent (www.cursus.pro et cursus-seven.vercel.app) : mémoire propre à chacune.

## Jeux « livres » : Devine le livre, Quel lecteur es-tu ? (05/10/2026)

Idée de Joseph : un jeu autour de l'écriture, des romans et des best-sellers de France et de Belgique. **Données** :
`public/jeux/livres.json` (33 fiches : 28 romans, 5 BD — titre, auteur, pays, année, genre, époque, lieu, `palmares`,
résumé de 2 phrases, 5 indices du vague au parlant, 6 dimensions 0-4 pour le questionnaire). Fiches ÉCRITES par Claude
de mémoire (pas de recopie de quatrième de couverture), sans accès aux classements : le web n'était joignable que par
recherche (extraits), pas par lecture des pages (Livres Hebdo, Edistat, Fnac Belgique, Filigranes, ActuaLitté bloqués).
Seuls les chiffres 2025 vus dans ces extraits figurent dans `palmares` (Astérix en Lusitanie ≈ 1,54 M d'exemplaires ;
La Maison vide, Goncourt 2025, ≈ 500 000 en grand format ; McFadden autrice la plus vendue) ; le reste = prix connus
(Goncourt 2018/2021/2022/2023/2024, Renaudot 2021/2024…) ou « grand succès de librairie ». **Ce n'est PAS un palmarès
« de l'année » à jour** : les nouveautés de la rentrée 2026 ne sont pas dedans (inconnues de Claude, non vérifiables).
Fiches les moins sûres (peu de détails de l'intrigue connus) : La Maison vide, Jacaranda. Pour ajouter les nouveautés :
Joseph envoie une capture du Top 20 Livres Hebdo/Edistat → fiches à écrire dans `livres.json` (ne jamais inventer
l'intrigue d'un livre qu'on ne connaît pas) puis `node scripts/verifier-livres.mjs` (champs, 5 indices, dimensions,
indices qui ne contiennent pas les mots du titre). Afficher la date du palmarès quand il y en aura un.
- `src/lib/jeuLivres.js` (moteur pur) ; `DevineLeLivre.jsx` : 10 manches, 4 propositions (3 distracteurs du MÊME format),
  bonne réponse = 6 − indices affichés, une erreur dévoile l'indice suivant, fiche après chaque livre, stats `livres` ;
  `QuelLecteur.jsx` : 8 questions (6 axes suspense/émotion/noirceur/réalisme/exigence/humour + époque + roman/BD),
  score = Σ(4 − écart) (+2 époque), le format filtre ; 3 livres + « ce qui vous rapproche ». Gratuit, sans IA.
- Entrées `leger: true` dans `JEUX` (SalleDesJeux.jsx) : ne chargent PAS le dictionnaire de 411 000 mots, seulement
  `livres.json`. Liens directs : `/?jeu=livre`, `/?jeu=lecteur`.
- Vérifié à 360 px : partie complète de 10 livres (somme des points == score final), questionnaire jusqu'aux résultats,
  `scrollWidth == innerWidth`. Idée non faite : « Dans quel rayon va mon manuscrit ? » (avec IA, payant).

## Mots en cercle (05/10/2026)

Idée de Joseph (capture d'un jeu de type « Word Connect » : lettres en cercle reliées du doigt, mots rangés dans une grille,
première lettre de chaque mot donnée en facile). Nommé « Mots en cercle » (pas de nom de marque). `src/lib/motsEnCercle.js`
(moteur pur) + `MotsEnCercle.jsx` + `SlotsCanvas` / `RoueCanvas` (dessin.jsx, canvas : mode sombre forcé).
- Niveau = un mot courant de 6 (facile) ou 7 lettres (moyen, difficile) ; la grille contient ce mot et les mots COURANTS
  (`mots-courants.txt`, par fréquence, présents au dictionnaire) formables avec ses lettres, 3 lettres minimum : 8 / 12 / 16 mots.
  Soluble par construction. Tout autre mot du dictionnaire formable = BONUS (compteur ⭐, pas obligatoire). `EXCLUS` : interjections
  et sigles de la liste de fréquence (EUH, USA, BEN, REA, HEU…) jamais mis dans la grille (acceptés en bonus s'ils sont au dico).
- Interaction : glisser de lettre en lettre (`pointer` sur le canvas, `touch-action: none`), relâcher valide, revenir sur
  l'avant-dernière lettre annule la dernière ; 🔀 mélanger, 💡 indice (dévoile une lettre du mot le plus long restant), Solution.
  Grille : `SlotsCanvas` répartit les mots en 1 à 4 colonnes, la plus COMPACTE à cases ≥ 20 px (sinon le cercle sort de l'écran).
- **Bug « les mots ne se construisent pas » sur mobile (05/10/2026)** : `RoueCanvas` relisait `cheminRef.current`, mis à jour seulement au rendu
  suivant ; un doigt rapide envoie plusieurs `pointermove` avant que React ne redessine → les lettres déjà prises étaient écrasées (la souris,
  lente, ne le montrait pas : le test d'origine n'avait JAMAIS reçu de vrais événements tactiles). Corrigé : `cheminRef` est mis à jour
  immédiatement, le segment parcouru est échantillonné (une lettre traversée entre deux événements n'est plus ratée), `setPointerCapture`
  protégé (try/catch), pas de menu contextuel ni de sélection au toucher long. Vérifié par une RAFALE d'événements dans la même tâche et
  par de vrais événements tactiles (CDP `Input.dispatchTouchEvent`, 1 ou 2 points par segment) : facile, moyen, difficile terminés au doigt.
  **Règle** : tout geste continu (glisser) se teste avec des événements tactiles rapides, pas seulement à la souris.
- `window.__cercle` (niveau courant) n'existe qu'en dev (`import.meta.env.DEV`) : sert aux tests automatiques.
- Vérifié à 360 px (souris Playwright, sombre forcé) : niveaux facile et difficile joués jusqu'au bout, « au moins 3 lettres »,
  « déjà trouvé », `scrollWidth == innerWidth`. NON testé : doigt réel (événements tactiles), bonus (mots hors grille).
  Lien direct : `/?jeu=cercle`. Pas de thème « livres » (idée possible : mots du lexique littéraire).

## Palmarès réel des ventes (Edistat, semaine 39) et jeu « Au palmarès » (05/10/2026)

Joseph a collé le **Top 200 hebdomadaire Edistat, semaine 39 (21–27 septembre 2026)** — la source que Claude n'avait pas pu lire
lui-même (pages bloquées). Saisie dans `scripts/donnees/palmares-semaine-39-2026.txt` (une ligne par livre : rang|évolution|semaines|
titre|auteur|segment|éditeur|date|prix) puis `node scripts/importer-palmares.mjs <fichier> 39 2026-09-21 2026-09-27` →
`public/jeux/palmares.json` ; contrôle `node scripts/verifier-palmares.mjs` (200 lignes, rangs, dates, prix). Le tableau d'Edistat
colle des titres SANS accents et des auteurs « nom, prénom » en minuscules : les titres et noms ont été corrigés à la main pendant la
saisie (premier auteur seulement ; traducteurs et illustrateurs ignorés). « E » = entrée ou retour dans le Top 200. Ex æquo : rang
répété (83, 110, 152, 169, 173, 178, 180). Ligne 200 : éditeur tronqué dans la source (« La martiniere j » → La Martinière Jeunesse),
sans date ni prix. Pour une nouvelle semaine : nouveau fichier de saisie + import ; les fiches `palmares` de `livres.json` citant un
rang sont alors périmées (elles disent « semaine 39 »).
- **Au palmarès** (`AuPalmares.jsx`, `src/lib/jeuPalmares.js`) : 10 questions de comparaison entre deux livres (mieux classé, dans le
  Top 200 depuis le plus longtemps, EDITION parue en premier, EDITION la plus chère ; écarts nets : ≥ 8 rangs, ≥ 10 semaines, ≥ 6 mois,
  ≥ 3 €) ; livres jouables = hors Enseignement, codes juridiques, plans comptables, un exemplaire par titre+auteur (156 sur 200). La date et
  le prix sont ceux de l'ÉDITION classée (L'Étranger = Folio 1972), pas la première parution : c'est dit dans l'écran. Onglet « Le
  classement » : seulement les 20 premiers, avec la source. Vérifié : 300 parties simulées (3 000 manches, 0 incohérente) ; UI à 360 px.
- **Réserve juridique à régler par Joseph** : Edistat est un service commercial (la mention « Accès gratuit » ne couvre que quelques lignes) ;
  `palmares.json` contient les 200 lignes et est servi publiquement. Le classement affiché se limite aux 20 premiers, mais les 200 sont
  exploitées par le jeu. Avant un usage commercial large : vérifier les conditions d'Edistat / demander l'autorisation, ou réduire les données.
- `livres.json` passe à 48 fiches (+15 livres du palmarès que Claude connaît bien : L'Étranger, 1984, La Promesse de l'aube, Ce que le jour
  doit à la nuit, Les Misérables, Le Journal d'Anne Frank, On ne badine pas avec l'amour, Antigone, La Vague, Matin brun, Anne de Green Gables,
  Le Royaume de Kensuke, One Piece, Blue Lock, Solo Leveling), avec leur rang réel de la semaine 39 dans `palmares`. Formats : roman, recit,
  theatre, bd (`groupe()` : roman+récit ensemble ; le filtre du questionnaire dit « roman ou récit » / « BD ou manga »). NON ajoutés : toutes
  les nouveautés 2026 du palmarès (Le casse du siècle, C'était ça ou mourir, Les Évadées…) dont Claude ne connaît pas le contenu —
  ne jamais inventer l'intrigue ; ajouter une fiche seulement si Joseph en fournit un résumé ou si le livre est connu.
- **Cercle trop grand sur le GSM de Joseph (05/10/2026, capture 392×~660 px utiles)** : `RoueCanvas` mesure la place RESTANTE sous la grille
  (position du cadre dans son conteneur défilant, `visualViewport`) et se dimensionne entre 170 et 290 px pour que le cercle ET la
  rangée de boutons tiennent sans défiler ; le message (« ✔ MOT », « déjà trouvé »…) est dessiné DANS la bande du haut du canvas
  (plus de ligne vide au-dessus) ; titre et explication retirés pendant la partie ; cases de la grille jusqu'à 17 px (3 colonnes en
  difficile) ; boutons compacts. Vérifié à 392×640, 360×600, 360×740 (facile et difficile) : cercle et boutons visibles sans défiler.
  Test automatique : les messages n'étant plus du texte DOM, ne plus les chercher avec `getByText`.

## Pauses « bouger » : rappel discret quand on écrit longtemps (24/10/2026)

Idée de Joseph (GSM) : quand on reste longtemps assis à écrire on ne voit pas le temps passer ; proposer des mouvements (inspirés du
tai chi sur chaise dont il avait une liste, restée sur son ordinateur — non retrouvée par Claude : à lui redemander). Accord : « Ok ».
- `src/lib/pauseBouger.js` (PUR) : réglages (`localStorage` `cursus-pause-bouger-v1` : `actif` — par défaut OUI —, `minutes` — 30, choix
  20/30/45/60 —, `jours` = pauses terminées par date, 60 jours gardés) ; règles : `avancer()` (≥ 2 min sans geste ne comptent plus, ≥ 5 min
  sans geste = pause réelle, compteur à zéro, onglet caché = rien) ; `doitInviter()` (échéance atteinte ET silence de 5 s — jamais en
  pleine phrase — ou échéance dépassée de 5 min ; report « dans 10 min » respecté). Testées à part (node).
- `PauseBouger.jsx` (monté une fois dans `AppConnectée`) : minuteur (gestes `keydown/pointer*/touch/wheel/scroll`, tic 1 s), bandeau
  d'invitation en bas (« Oui, on y va » · « Dans 10 min » · « Pas maintenant » · « Ne plus me proposer »), ne vole ni focus ni curseur ;
  communique avec la page par les événements `cursus-pause-reglages` et `cursus-pause-demarrer` (detail `{ ids }` facultatif).
- `SessionPause.jsx` : séance plein écran (pause express = 3 mouvements : souffle + haut du corps + bas/se lever ; ou un seul mouvement
  depuis la page), figure animée, consigne, décompte, « mouvement suivant » manuel ; fin = pause comptée (`noterPause`).
- `FigureChaise.jsx` : personnage assis/debout dessiné sur CANVAS (mode sombre forcé) et animé depuis les images clés de
  `src/lib/exercicesPause.js` (8 mouvements : souffle du ciel, ouvrir les bras « inspiré du tai chi », épaules, cou, torsion, mains et
  poignets, chevilles, se lever). **Dessin 100 % original** : les schémas de tai chi sur chaise trouvés en ligne sont payants (Jo Deluk,
  livre de Liuhe Chen) ou sous droits (fiche PDF taichi.help) — NE PAS les copier. Respecte `prefers-reduced-motion`.
- `PagePauseBouger.jsx` + entrée de menu « 🧘 Pauses bien-être » (`id: "pause"` dans la navigation, donc aussi dans le tiroir mobile) :
  activer/désactiver, intervalle, « faire une pause maintenant », liste des mouvements à essayer, compteur du jour / des 7 jours.
- Texte de prudence (`AVERTISSEMENT`) affiché en fin de séance et sur la page : mouvements doux, arrêter au moindre inconfort, pas un avis
  médical. Pas de chiffres de santé (l'infographie LinkedIn de Joseph est non sourcée : on n'a pas repris ses statistiques).
- Vérifié dans l'app complète à 360 px (Supabase simulé, minutes = 0,1 dans le localStorage pour le test) : pas de bandeau pendant l'activité,
  bandeau après un silence, report, séance express complète, compteur incrémenté, page de réglages, aucun débordement, aucune erreur JS ;
  toutes les images clés de chaque mouvement contrôlées visuellement. NON testé : téléphone réel, usage sur plusieurs heures.
- Pistes non faites : illustrations plus riches (Æncre qui montre les gestes), lecture à voix haute du texte PENDANT la pause (utilise la
  synthèse vocale payante), liste de mouvements de Joseph à intégrer, voix guidée, rappel quand l'app est en arrière-plan.

## Audit de préparation à la commercialisation de CursEdit/CursAudit (17/10/2026)

Joseph : « je pense qu'à présent CursEdit et Cursaudit sont suffisamment au point que pour être
commercialisé... Peux tu en faire un audit ? ». Audit mené par lecture réelle du code (pas une
réponse de principe), 5 points relevés, dont un déjà explicitement non refermé par Joseph lui-même :
le point 1 du GO/NO-GO fiabilité des IA (03/10/2026) notait que `verification-deux-ia` n'avait
toujours aucun accès à une source externe pour les affirmations théoriques/factuelles — resté « le
chantier suivant si Joseph le confirme » depuis le correctif des Références de CopiloteIA. Joseph :
« oui, commence par le point 1 ». Les points 2 à 5 (lecture d'image par CursAudit encore incomplète,
revérification mobile de CursAudit/Bibliothèque, suivi de coût par caractère pour la voix,
"Layer 2" de citation exacte) restent non traités, signalés mais pas corrigés dans cette passe.

## Point 1 traité : vérification externe des affirmations théoriques dans verification-deux-ia (17/10/2026)

Même principe que les Références de CopiloteIA (03/10/2026) : un statut ou une affirmation jamais
recoupés contre une source EXTÉRIEURE à l'IA qui les énonce ne sont que sa propre parole — et une
seconde IA d'accord ne compte toujours pas comme preuve indépendante (c'est le risque même du
protocole à deux IA). Détail complet : voir la note en tête de
`supabase/functions/verification-deux-ia/index.ts` et la nouvelle section du
15/08/2026 du protocole (`docs/protocole-verification-approfondie-deux-ia.md`).

- Le tour Claude (A1/A2, rôle « analyseur_initial ») dispose maintenant de l'outil `web_search`
  natif d'Anthropic dans le MÊME appel que celui qui produit la sortie structurée (`tool_choice`
  passe de forcé à `"auto"` dès que la recherche est activée). Combinaison non testée ailleurs dans
  ce dépôt — CopiloteIA utilise la recherche web uniquement avec une sortie texte libre, jamais
  combinée à un second outil forcé — à surveiller au premier usage réel.
- Chaque `claim` de registre `theorique_general` ou `symbolique_spirituel` (le cas nommé dans le
  GO/NO-GO : attribution d'une idée à un théoricien nommé) porte `source_verification` (URL
  revendiquée par Claude, jamais inventée d'après la consigne), puis `source_confirmée`, calculé
  par une fonction pure (`recouperClaimsAvecRecherche`, aucun appel IA, le même module existe aussi
  dans `_shared/moteur-ia-structure.ts` pour un futur déploiement par CLI) contre les résultats
  RÉELLEMENT renvoyés par l'outil pendant ce tour — ne peut que RÉTROGRADER vers `false`, jamais
  confirmer sur la seule parole du modèle.
- GPT (le critique) voit `source_confirmée` dans `tour_precedent` et est explicitement averti par
  son system prompt de ne jamais le traiter comme acquis s'il est absent ou faux.
- Sortie finale : nouveau champ `claims_theoriques_non_confirmees` (toutes les affirmations
  factuelles/théoriques jamais confirmées, tous tours confondus) — affiché côté client
  (`PanneauVerification`, `CopiloteIA.jsx`) en badge rouge dédié, sur le même principe que le badge
  « IA affirme vérifié — non confirmé par Cursus » des Références.

**Limite assumée, pas corrigée ici** : GPT n'a toujours aucun accès à une recherche indépendante —
l'outil `web_search` hébergé d'OpenAI n'existe que sur l'API Responses, pas sur Chat Completions
(utilisée ici pour sa sortie JSON stricte) ; migrer uniquement pour ça était jugé hors périmètre de
ce premier correctif. GPT bénéficie malgré tout, pour la première fois, d'un signal non
auto-déclaré (celui de Claude, recoupé mécaniquement) plutôt que de juger une affirmation
théorique sur sa seule plausibilité. Pas de "Layer 2" non plus (relire soi-même la page confirmée
pour vérifier que la citation exacte y figure) — seule l'existence réelle de l'URL est confirmée,
pas le contenu précis de la page, comme pour les Références de CopiloteIA. NON TESTÉ EN CONDITIONS
RÉELLES (ni le couple `web_search` + outil de sortie structurée forcé dans le même appel Claude, ni
le comportement du badge côté UI sur un vrai cas théorique/factuel).

## Point 2 traité : CursAudit lit enfin les images intégrées au .docx (17/10/2026)

Suite de l'audit de préparation à la commercialisation : point 2, "lecture d'image par CursAudit
encore incomplète" (`docs/liste-attente.md` #4). En creusant AVANT d'écrire du code, le diagnostic
s'est révélé plus profond que prévu : la note de la liste d'attente pensait que CursAudit relisait
les images de CursEdit — en réalité CursAudit a son propre pipeline, totalement séparé (un .docx
téléversé spécifiquement pour l'audit, lu par `segmenterCursAudit.js`), qui ne lisait QUE le texte
des paragraphes Word (`<w:t>`) : aucune image n'était jamais extraite, ni côté client ni côté
serveur, même pour un fichier qui en contient. Soumis à Joseph avant de se lancer (ampleur du
chantier, bien au-delà d'un correctif ciblé) : « Chantier complet maintenant ».

- `src/lib/segmenterCursAudit.js` récupère EXACTEMENT la lecture OOXML déjà éprouvée dans
  `ImportDocx.jsx` pour CursEdit (24/09/2026) — `idsImagesDuParagraphe`/`téléverserImagesDocx`
  déplacées là plutôt que dupliquées (même bucket `images-manuscrits`) ; `ImportDocx.jsx` les
  importe désormais d'ici au lieu d'en garder sa propre copie.
- `analyserStructureDocx` associe à chaque paragraphe ses images (URLs publiques, téléversées une
  seule fois pour tout le document) ; `regrouperParNiveaux` les reporte vers la bonne unité —
  même principe que `titresEnAttente` pour un titre non retenu comme frontière : un paragraphe
  qui ne porte qu'une image (sans texte propre) n'est plus silencieusement perdu par le filtre
  `!texte`, exactement le cas d'origine ("Oracle du Sermon sur la montagne", une image par carte,
  souvent sans texte propre).
- `audit_sections.images` (colonne jsonb, migration `2026-10-17-audit-sections-images.sql` — **à
  exécuter par Joseph dans l'éditeur SQL de Supabase**) : tableau parallèle à `texte_source`,
  rempli par `auditsAPI.créer()` et `auditsAPI.remplacerContenu()` (réimport après correction).
- `orchestrer-audit-cursaudit` — le pipeline RÉELLEMENT exécuté par "Lancer/Continuer l'analyse"
  (voir son propre commentaire "FICHIER AUTONOME") — et `analyser-unite-cursaudit` (même correctif
  par cohérence, bien que ce second fichier semble non relié à l'UI actuelle, cf. note du
  01/10/2026 sur le correctif `thinking`) transmettent désormais les images de l'unité analysée
  (plafonnées à 3, même limite que CopiloteIA) à Claude ET à GPT, en blocs image natifs — jamais
  celles des unités voisines (le voisinage ne sert qu'à SITUER le texte, jamais à être noté
  lui-même, règle déjà en place pour le texte).

**Limite assumée, pas corrigée ici** : GPT (`gpt-4o`) reçoit les images via l'API Chat Completions
(vision native, pas besoin de l'API Responses pour ça, à la différence de `web_search` — voir
point 1 ci-dessus) — pas de limite nouvelle de ce côté. **NON TESTÉ EN CONDITIONS RÉELLES** : la
migration SQL n'est pas encore exécutée au moment de ce correctif, donc la chaîne complète (import
.docx avec images → audit créé → analyse par Claude/GPT) n'a pas pu être vérifiée de bout en bout
sur un vrai fichier contenant des images — seul `npm run build` (compilation du bundle client) a
été vérifié.

## Point 3 traité : revérification mobile CursAudit/Bibliothèque (17/10/2026)

Vérifié RÉELLEMENT en conditions mobiles — pas une relecture de code seule : serveur Vite local +
Playwright (Chromium pré-installé, `/opt/pw-browsers`), fenêtre fixe 360×760 px (jamais l'émulation
mobile de Playwright, qui élargit la fenêtre au contenu et masque le problème — piège déjà noté le
30/09/2026), session Supabase et tables REST simulées (aucun identifiant réel nécessaire).

- **CursAudit** (écran de création, questionnaire inclus) : déjà propre, `scrollWidth == innerWidth`
  sur tout le formulaire (brouillon restauré, titre, texte collé/import Word, palier, mode IA, prix,
  consentement). Rien à corriger.
- **Bibliothèque — bug réel trouvé et corrigé** : seule vue de tout le dépôt avec une grille à colonne
  FIXE (`gridTemplateColumns: "280px 1fr"`) sans aucune variante `estMobile`, contrairement à la règle
  déjà établie ailleurs. Pas de défilement horizontal (donc invisible au seul test `scrollWidth`), mais
  le panneau droit (fiche d'un livre, formulaire d'ajout) s'écrasait dans les ~80 px restants à 360 px :
  titre et auteur du livre COUPÉS net par l'`overflow: hidden` du panneau (ex. "L'interprétation des
  rêves" tronqué en "L'interp…" / "des rêv…"), citation réduite à un mot par ligne, bouton "+ Nouvelle
  citation" à peine lisible. Trouvé seulement en peuplant un vrai livre (l'état vide par défaut ne
  l'aurait jamais montré) — leçon à retenir : un écran vide ne suffit pas à vérifier une mise en page.
  Corrigé sur le même principe que Editeur.jsx/CopiloteIA (panneau plein écran plutôt que deux colonnes
  pressées) : `Bibliotheque.jsx` reçoit maintenant `estMobile` (passé depuis `App.jsx`, qui le calcule
  déjà) ; sur mobile, liste ET fiche ne sont JAMAIS affichées en même temps — un seul panneau à la fois,
  plein écran, avec un bouton "← Retour" pour revenir à la liste depuis la fiche ou le formulaire
  d'ajout. Revérifié après correctif : titre/auteur/tags entièrement lisibles, citation sur toute la
  largeur, formulaire d'ajout de livre lisible de bout en bout.
- **Corrigé au passage** : en testant l'écran de création d'un audit, repéré un message maintenant FAUX
  ("CursAudit analyse uniquement le texte — les images... ne sont pas prises en compte") laissé par le
  24/09/2026, jamais mis à jour par le correctif du point 2 ci-dessus le même jour. Reformulé selon la
  source choisie : vrai pour le texte collé (aucune image possible par nature), mais plus pour un import
  .docx (images désormais lues et transmises à l'analyse, voir point 2).
- **Non revérifié** dans cette passe : CursAuditDetail.jsx (écran de résultat d'un audit déjà traité) et
  CursAuditListe.jsx — lecture statique du code seulement (aucune grille à colonne fixe sans variante
  mobile trouvée, seulement des `1fr 1fr` déjà sans risque de débordement), pas de capture d'écran réelle
  faute d'un audit déjà terminé à charger dans ce test. Si un signalement mobile touche ces deux écrans,
  refaire le même test (serveur local + Playwright + Supabase simulé) plutôt que de supposer qu'ils sont
  sains par analogie.

## Point 4 traité : suivi de consommation voix (17/10/2026)

Gap documenté depuis le 01/10/2026 (section "Lecture à voix haute" ci-dessus) : `lire-texte` et
`transcrire-audio` ont chacune un coût réel chez OpenAI à chaque appel, mais rien n'en gardait
trace — seule la vérification "abonnement actif" existait côté `lire-texte`. Jusqu'ici
surveillable uniquement via platform.openai.com/usage, qui confond cette consommation avec tout
autre usage OpenAI du compte Cursus.

- `usage_voix` (table, migration `2026-10-17-usage-voix.sql` — **à exécuter par Joseph dans
  l'éditeur SQL de Supabase**) : une ligne par appel réussi. `caracteres` (lecture à voix haute :
  longueur EXACTE du texte envoyé) et `taille_octets` (dictée vocale : poids du fichier audio reçu)
  sont indépendants, seul le champ pertinent à la fonctionnalité est rempli. **Volontairement AUCUN
  coût en euros calculé nulle part** (ni dans la table, ni dans l'écran) : les tarifs OpenAI ne sont
  fixés nulle part dans ce dépôt, un chiffre figé ici deviendrait faux en silence au premier
  changement de tarif — le volume brut reste exact quoi qu'il arrive, à rapprocher de
  platform.openai.com/pricing pour obtenir un coût.
- `lire-texte`/`transcrire-audio` : écrivent chacune leur ligne APRÈS un appel OpenAI réussi,
  jamais avant — un échec d'écriture dans `usage_voix` (table pas encore créée, etc.) est journalisé
  en console mais ne fait JAMAIS échouer la lecture/dictée elle-même pour l'auteur·ice.
- `taille_octets` pour la dictée est un PROXY du volume, pas une mesure exacte : OpenAI facture
  cette API à la DURÉE de l'audio, pas à son poids, mais `gpt-4o-mini-transcribe` ne renvoie pas
  cette durée de façon confirmée (contrairement à whisper-1 et `verbose_json`) — non demandé ici
  pour ne pas risquer de casser un appel qui fonctionne déjà pour un champ non garanti sur ce
  modèle. `duree_secondes` existe déjà en base pour le jour où une source fiable serait disponible.
- `admin-usage-voix` (nouvelle Edge Function, service_role, réservée à
  `joseph.pioggia@gmail.com` — même principe que `admin-journal-erreurs`) agrège le mois civil en
  cours : totaux par fonctionnalité + détail par compte (email résolu). Nouvel écran
  `UsageVoix.jsx`, entrée de menu "Usage voix" à côté d'Administration/Supervision/Journal des
  erreurs (visible seulement pour Joseph).
- **Repéré au passage, PAS corrigé** : contrairement à `lire-texte`, `transcrire-audio` n'a JAMAIS
  vérifié d'abonnement actif — tout compte authentifié peut consommer cette API sans palier payant.
  C'est un gap d'ACCÈS, distinct du suivi construit ici (changer qui peut utiliser une
  fonctionnalité n'est pas un simple ajout d'observabilité, à traiter séparément si Joseph le
  confirme).
- **NON TESTÉ EN CONDITIONS RÉELLES** (migration pas encore exécutée au moment de ce correctif) :
  seul `npm run build` a été vérifié — l'écriture réelle dans `usage_voix` depuis un vrai appel
  OpenAI, et l'agrégation dans l'écran "Usage voix", restent à confirmer après la migration.

## Mise en place du paiement (17/10/2026) — pas un chantier à construire, déjà largement fait

Dernier point de l'audit de préparation à la commercialisation. Avant d'écrire du code, vérifié
l'état réel : `creer-session-checkout`/`stripe-webhook` forment déjà un pipeline Stripe Checkout
mature, durci par plusieurs correctifs réels au fil des mois (recalcul du prix CursAudit côté
serveur contre la fraude, anti-doublon d'abonnement, codes promo consommés atomiquement sur
paiement confirmé) ; `prix-stripe-config.mjs` porte un vrai catalogue à 5 paliers ; trois pages
légales détaillées existent déjà (`PagesLegales.jsx` : Mentions légales, CGV, Politique de
confidentialité, avec références au Code de droit économique belge). Ce n'est donc pas "à mettre
en place" au sens de construire — c'est déjà construit. Trois points bloquent réellement un
lancement, confirmés directement avec Joseph :

1. **Stripe est toujours en mode TEST** (compte pas encore vérifié pour de vrais paiements —
   KYC/coordonnées bancaires, une démarche sur le dashboard Stripe, rien que du code ne peut
   faire). Avant de passer en live : vérifier le compte, probablement recréer les Prix en mode
   live (test et live sont deux catalogues Stripe séparés malgré des ID de forme identique), puis
   mettre à jour `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` (secrets Supabase) ET les deux
   mappings price_id → palier qui doivent rester synchronisés : `prix-stripe-config.mjs` (client)
   et `PALIERS` dans `stripe-webhook/index.ts` (serveur).
2. **La structure juridique reste en suspens.** `PagesLegales.jsx` utilise "HMS-i SA" explicitement
   marqué provisoire le 14/09/2026 ("une nouvelle entité à créer sous un mois") — ce délai est
   dépassé depuis près de trois semaines au 17/10/2026. Tant que ce n'est pas tranché,
   `IDENTITE_EDITEUR` (le seul endroit à modifier) reste provisoire — risqué d'encaisser de vrais
   paiements sous un nom qui pourrait encore changer. Les pages elles-mêmes recommandaient déjà
   une relecture par un avocat avant mise en ligne publique définitive, pas faite non plus.
3. **Bug réel trouvé et corrigé** : `creer-session-checkout` redirigeait après paiement
   (`success_url`/`cancel_url`) vers `cursus-seven.vercel.app`, pas `cursus.pro` — déjà le domaine
   réellement utilisé par l'auteur·ice (voir `ModeEmploi.jsx`, les commentaires d'`App.jsx` sur
   "quand je clique sur cursus.pro"). Un client qui paie depuis cursus.pro se serait retrouvé
   redirigé vers une AUTRE origine après paiement — session Supabase (`localStorage`, propre à
   chaque origine) absente là-bas, l'écran de retour de paiement (`?abonnement=succes` /
   `?audit=succes`, lu dans `App.jsx`) risquant de s'afficher à un visiteur apparemment déconnecté
   plutôt qu'au client qui vient de payer. `URL_BASE` pointe maintenant vers `https://cursus.pro`.
   Cause : un correctif du 03/08/2026 avait déjà aligné ce fichier sur "la bonne adresse de
   production" de l'époque (cursus-seven.vercel.app) — cursus.pro l'a remplacée depuis sans que ce
   fichier ne suive.

**Prochaine étape, pas commencée** : vérifier le compte Stripe ensemble (dashboard) pour confirmer
l'état exact avant toute bascule en mode live — rien d'autre n'a été changé côté paiement dans
cette passe que le correctif de redirection ci-dessus.

## Correction rapide dans CursEdit (22/10/2026)

Demande de Joseph : le Co-pilote (suggestions par passage, à trancher une à une) prend des heures sur un
texte brut, alors qu'une seule passe de correction prend quelques minutes. Bouton à part « ✨ Correction
rapide » dans l'en-tête de l'éditeur (`Editeur.jsx`, masqué en lecture seule) → `CorrectionRapide.jsx` +
moteur `src/lib/correctionRapide.js`.
- Flux : sélection ou chapitre entier → paragraphes en lots de 4000 car. (3 appels `claude-prox` en parallèle,
  `thinking: disabled`) → l'IA renvoie chaque paragraphe corrigé (`[[n]] texte`) + `[[REMARQUES]]` → diff mot à
  mot → revue (cartes décochables) → application en UNE transaction TipTap (un Ctrl+Z annule tout).
- Deux niveaux : fautes seulement / fautes + fluidité légère (défaut, mémorisé). Jamais de réécriture ni d'ajout :
  fragments et faits douteux sont SIGNALÉS (encadré « À regarder vous-même »), pas modifiés.
- Garde-fous : un paragraphe renvoyé vide ou dont la longueur varie de plus de 30 %/35 % est ignoré ; seuls les
  paragraphes ne contenant QUE du texte sont traités (images, notes, sauts de ligne = ignorés et comptés) ; à
  l'application, un paragraphe modifié entre-temps est sauté. Remplacements ciblés → gras/italique conservés.
- Vérifié : diff + reconstruction exacte, lecture de la réponse, découpage en lots, application sur un vrai
  document ProseMirror (marques conservées) ; `vite build` OK. NON TESTÉ en conditions réelles : l'appel IA
  (abonnement + session requis) et l'interface dans le navigateur.

## Voix : premier son rapide, quota par palier, crédits (22/10/2026)

Retours/demandes de Joseph : « très long avant de lire à haute voix » ; « une idée du coût de ce luxe ? » ; « me
permettre de facturer ce service » ; « cette info fait partie du pack » (= la voix figure dans la liste de
fonctionnalités de chaque palier, avec son plafond).
- **Premier son** : `lire()` coupe la 1re tranche à ~200 car. (`TAILLE_PREMIÈRE_TRANCHE`), le reste suit en une tranche
  préchargée — le délai est celui de la génération COMPLÈTE de la 1re tranche. Gain non mesuré (dépend d'OpenAI).
- **Coût** (estimation web, NON exacte, l'API ne renvoie pas d'usage) : ≈ 1,5 centime par minute d'audio ≈ 1 000 car.
  (0,60 $/M jetons texte + 12 $/M jetons audio). Un livre de 400 000 car. ≈ 6 €. Vrai coût : platform.openai.com/usage.
- **Quota par palier** : `quotas_paliers.caracteres_voix_mensuels` (migration `2026-10-22-quota-voix.sql`, **à exécuter par
  Joseph**) — valeurs PROPOSÉES : Découverte 10 000, Essentiel 30 000, Initié 60 000, Auteur/Studio 150 000 (modifiables par
  UPDATE). Sans la migration, `QUOTA_DEFAUT = 30000` pour tous (la fonction dégrade proprement). Le texte marketing est dans
  `CONTENU_PALIERS` (`contenuPaliers.js`) : **à garder synchronisé à la main** avec ces valeurs (même principe que « 200
  analyses IA / mois » vs `tokens_mensuels`).
- **`lire-texte`** (à REDÉPLOYER) calcule le solde (`calculerSolde`) : refus 429 + message quand le mois est à/au-dessus du
  disponible (l'appel qui franchit la limite passe) ; `{ solde: true }` renvoie `{ utilise, quota_inclus, credits, disponible,
  restant }`. Affiché dans l'en-tête de l'éditeur (« N k car. restants », rouge sous 10 %), rafraîchi après chaque lecture.
- **Crédits (recharges)** : table `credits_voix` créée, PAS reliée à Stripe (ni écran d'achat, ni webhook). Contrairement à
  `credits_ia` (additionné à chaque mois sans s'épuiser), ils se CONSOMMENT : ils ne couvrent que le dépassement du quota
  (mois courant et mois passés). Offrir des caractères à la main : voir l'exemple en bas de la migration. Limite connue :
  PostgREST plafonne à 1 000 lignes par requête — sans effet pour le calcul du mois, mais l'historique complet (utilisé
  seulement si le compte a des crédits) pourrait être sous-compté au-delà de ~1 000 appels.
- Vendre une recharge reste bloqué par : Stripe en mode test, structure juridique provisoire (voir « Mise en place du paiement »).
- NON TESTÉ en conditions réelles (migration + redéploiement non faits au moment de ce correctif) : seul `vite build` a été vérifié.

### Correction rapide — premier retour d'usage (22/10/2026, « pas du tout ce que j'attendais »)
Capture de Joseph sur un chapitre réel : l'IA changeait les traits d'union en tirets (« Faut–il »), les guillemets droits
en « », les apostrophes ; elle signalait des numéros de paragraphes « absents » (trous dus aux paragraphes écartés) et des
icônes d'interface. Corrigé : (1) `sansChangementsDeStyle()` supprime MÉCANIQUEMENT tout changement de pure typographie
(tirets, apostrophes, guillemets, « ... » → « … », espaces insécables), quelle que soit la réponse de l'IA ; un changement
qui touche une lettre ou un espace simple est conservé ; (2) la consigne le dit aussi ; (3) numérotation continue envoyée
à l'IA puis ré-associée aux vrais paragraphes ; (4) paragraphes de moins de 3 mots (icônes, « Envoyer ») non envoyés.
Ce que Joseph attendait exactement n'est pas encore confirmé : à redemander s'il reste insatisfait.

### Correction rapide — 2e retour : ce que Joseph attendait vraiment (22/10/2026)
« Je m'attendais à une correction du type de celle que tu m'as proposée [dans le chat, sur son texte des rayons du soleil
réfléchis par la lune] et non cette correction orthographique qui existe déjà par ailleurs » = une RELECTURE ÉDITORIALE, pas
seulement des fautes : texte corrigé + liste de ce qu'il doit regarder lui-même (fragments orphelins et où les replacer,
phrases lourdes, faits/chiffres douteux, incohérences). Ajouté : `bilanDuTexte()` (`correctionRapide.js`), UN appel
séparé sur le texte ENTIER (parties de 30 000 car. au-delà), hors lots (un fragment n'est « orphelin » que par rapport au
reste) → rubriques `CATEGORIES_BILAN`, affichées sous les corrections (« Bilan de relecture »). Les remarques par lot sont
supprimées (le bilan les remplace). Règles du bilan : citer un extrait exact, aucune interprétation psychologique, et
SURTOUT aucun fait tranché : l'IA n'a pas accès au web, ses doutes sont affichés comme « à vérifier, pas à croire »
(même principe que le GO/NO-GO fiabilité du 03/10/2026). NON TESTÉ en conditions réelles (appel IA) : vérifié seulement le
parsing du bilan et `vite build`. Si la qualité du bilan déçoit, ajuster `construireConsigneBilan()` en premier.

## « Vérifier le fond » — second bouton de CursEdit (22/10/2026)

Demande de Joseph (« allons pour celui-là, si le client le veut c'est lui qui payera ») : après la Correction rapide (fautes +
bilan qui SIGNALE sans trancher), un bouton séparé « 🔎 Vérifier le fond » qui fait ce que Claude avait fait en conversation sur le
texte des photons et de la lune. `src/lib/verifierLeFond.js` + `src/components/VerifierLeFond.jsx` (+ `src/lib/paragraphesEditeur.js`,
lecture des paragraphes TipTap, partagée avec CorrectionRapide).
- Deux temps (pour tenir dans le délai d'une Edge Function) : (1) extraction des affirmations vérifiables (≤ 8, sans web) ;
  (2) UNE vérification par affirmation avec l'outil `web_search` (max 3 recherches, 3 affirmations en parallèle).
- **Calculs refaits par le CODE** (`evaluerCalcul`, évaluateur restreint : chiffres et + - * / ( ) seulement) : l'IA ne fournit
  que l'expression et le résultat annoncé, les deux restent visibles ; ils ne passent pas par le web. Écart > 25 % = « écart
  important ». Si l'expression est mal posée le résultat est faux : l'écran demande de la relire.
- **Verdict recoupé mécaniquement** (même principe que les Références du Co-pilote, GO/NO-GO du 03/10/2026) : « confirmé » ou
  « contredit » sans URL parmi les `web_search_tool_result` réellement renvoyés → rétrogradé « incertain », et sa reformulation
  n'est pas proposée. Seule l'EXISTENCE de la source est confirmée, pas son contenu exact (pas de « Layer 2 ») : le lien est là
  pour que l'auteur·ice tranche.
- Reformulations jamais cochées par défaut ; appliquées en une transaction (Ctrl+Z annule), à l'endroit où l'extrait exact est
  retrouvé UNE seule fois dans le document actuel (sinon à reporter à la main).
- Coût : une recherche web par affirmation (≤ 8) + 1 appel d'extraction : nettement plus cher que la Correction rapide ; action à la
  demande, pas de quota séparé (compté dans les tokens du palier via claude-prox).
- Vérifié : extraction/lecture, calcul (700 000 km / 10 000 ans ≈ 7,99 m/h, cohérent avec « 8 »), rétrogradation d'une source
  inventée, localisation d'un extrait, `vite build`. **NON TESTÉ en conditions réelles** : appels IA, outil `web_search` dans un appel
  à sortie texte structurée (déjà utilisé ainsi par CopiloteIA), délai réel, qualité des verdicts.

## Éditeur compact sur mobile : plus de place pour le texte (24/10/2026)

Retour de Joseph (capture GSM, ~392×665 px utiles) : « la mise en page sur l'écran du GSM laisse peu de place pour le texte ». Mesure : l'en-tête
(titre du projet + du chapitre sur 2 lignes + 4 rangées de boutons), la barre d'outils (3 rangées) et le pied de page ne laissaient que ≈ 140 px
au texte. Corrigé dans `Editeur.jsx` (état local `mobile`, seuil ≤ 768 px comme App.jsx ; le BUREAU est inchangé, vérifié à 1280 px) :
- **En-tête sur UNE ligne** : ← · pastille · titre du chapitre (une ligne, « … ») · témoin de sauvegarde réduit à son icône (`court`) ·
  bouton « ⋯ » (`aria-label="Actions du chapitre"`) qui déplie, au besoin, format de page, copier, Correction rapide, Vérifier le fond,
  lecture à voix haute + voix + vitesse + solde, historique. Titre du projet masqué (le chapitre suffit). Pendant une lecture, un ⏹ reste
  visible dans la ligne même menu fermé.
- **Barre d'outils réduite à l'essentiel** (G, I, S, H2, listes, annuler/rétablir) + « Plus ▾ » qui déplie la barre complète (surlignage, couleurs,
  images, etc., inchangée : ses palettes s'ouvrent normalement, d'où pas de rangée défilante qui les rognerait).
- **Pied de page compact** (une ligne : caractères de la session, chapitre, durée, ⚙) ; l'édition des objectifs garde l'ancienne présentation.
- Marges du texte : 32 px → 10 px en haut ; 40/40 → 40/12 px (la gouttière des numéros de ligne reste à gauche).
- Bouton flottant « 🤖 Co-pilote » remonté à `bottom: 40` (au lieu de 64, ancien réglage du paragraphe « Éditeur de texte sur mobile ») et
  `right: 12`, pour couvrir moins de texte.
- Résultat mesuré (app complète, Supabase simulé) : zone de texte visible 140 px → 514 px à 392×665, largeur de ligne 312 → 340 px, aucune
  erreur JS, le gras fonctionne depuis la barre compacte. NON testé : clavier virtuel réel ouvert, tablette en portrait.
- Piste non faite : masquer automatiquement en-tête et barre quand le clavier est ouvert (mode « écriture pure »).

## Retrouver un texte effacé par erreur (24/10/2026)

Question de Joseph (GSM) : « si une partie du texte a été effacée par erreur, je fais quoi ? ». Deux filets existent : ↩ Annuler / ↪ Rétablir (barre compacte, TipTap, perdu au rechargement de la page) et « ↺ Historique » (versions permanentes dans `versions_noeuds`, derrière le menu « ⋯ » sur mobile). Lacunes corrigées dans `Editeur.jsx` : (1) un instantané n'était pris qu'à ≥ 50 mots d'écart → une suppression plus courte n'était jamais retrouvable : désormais AUSSI un instantané toutes les 5 min si le texte a changé ; (2) « Restaurer » écrasait le texte sans trace → le texte actuel est d'abord enregistré (« Avant restauration — … ») ; (3) le panneau d'historique (260 px fixes) écrasait le texte sur mobile → plein écran (`mobile`). NON testé dans le navigateur (seul `vite build`).

### Icônes des deux loupes (24/10/2026)
Choix de Joseph sur une planche de propositions : « surligner pour analyser » = A surligné en jaune + loupe (S4), « Vérifier le fond » = loupe + coche verte (F2). Dessinées sur canvas (`IconeLoupe.jsx`, mode sombre forcé). Vérifié : `vite build` seulement, pas de rendu visuel.

## Tableau de bord sur mobile (24/10/2026)
Retour de Joseph (capture GSM) : à l'ouverture de Cursus (vue « Tableau de bord »), les TITRES des livres étaient invisibles (seuls % et « En cours » visibles), page décalée, réapparaissant dans le tiroir. Cause : `TableauDeBord.jsx` n'avait aucune variante mobile (grilles 4 col / `1fr 320px` / `1fr 1fr`, marges 32 px) et utilisait des `var(--color-*)` non définies → couleur de texte héritée, inversée en blanc sur fond clair par le mode sombre forcé. Corrigé : valeurs de repli explicites dans chaque `var()`, une colonne sur mobile. Vérifié à 392 px (rendu isolé, `scrollWidth == innerWidth`) ; PAS dans l'app complète. Autres composants utilisant `var(--color-*)` sans repli : même risque (à vérifier si signalé).

### Barre d'outils mobile : plus de doublons (24/10/2026)
Quand « Plus ▾ » est ouvert, la rangée compacte ne garde que « Moins ▴ » (G/I/S/listes/↩↪ sont déjà dans la barre complète, dont ↩↪ agrandis sur mobile). « Vérifier le fond » reste dans l'en-tête (⋯) : il porte sur la sélection OU tout le chapitre (choix dans la fenêtre), donc pas un outil de mise en forme. Vérifié : `vite build` seulement.

## Dossier de création d'un livre (24/10/2026)

Demande de Joseph (après l'article sur Coral Hart et les livres générés par IA) : « pour chaque nouveau livre une trace, tant pour moi que pour mes clients, avec l'historique du livre et de sa production : avancées, dates, mots… ». Bouton « 🧾 Dossier de création » à côté de « Exporter en Word » (vue projet, `App.jsx`) → `src/lib/dossierCreation.js` (calcul PUR) + `src/lib/exportDossierWord.js` (lit `versions_noeuds` : date + mots SEULEMENT, jamais le texte ; génère le .docx).
- Contenu : synthèse (création, première/dernière trace, jours d'écriture, mots, objectif %, nombre d'instantanés), progression jour par jour (total de mots à la fin du jour = somme, par chapitre, du dernier instantané ≤ ce jour ; variation), détail par chapitre, encadré « ce que ce document est et n'est pas ».
- Limites assumées, écrites dans le document : instantanés pas à chaque frappe (≥ 50 mots d'écart, ou toutes les 5 min depuis le 24/10/2026 → historique des livres antérieurs clairsemé) ; indice de processus, PAS une preuve juridique ; l'usage d'IA n'est pas enregistré (aucun journal de ce type côté éditeur — piste : tracer Correction rapide / Co-pilote par projet).
- Vérifié : calcul (test node), génération du .docx dans un navigateur avec réponse Supabase simulée (contenu relu). NON testé : sur un vrai projet, grand volume (> 1000 instantanés : pagination prévue mais non exercée).
- Pistes non faites : version à l'écran, intégration à l'export Word du manuscrit, horodatage externe (tiers de confiance) pour valeur probante, journal d'usage de l'IA par projet.

### Registre d'usage de l'IA par livre (24/10/2026)
Suite du Dossier de création (« allons-y, voyons ce que cela donne »). Table `usage_ia_projet` (migration `2026-10-24-usage-ia-projet.sql` — **à exécuter par Joseph** dans l'éditeur SQL ; RLS propriétaire) : une ligne par événement (`outil` correction_rapide / verifier_le_fond / copilote ; `action` lance / applique ; `nb` = passages modifiés), JAMAIS de texte. `src/lib/usageIA.js` (`noterUsageIA`, silencieux) appelé : au lancement de la Correction rapide, de Vérifier le fond et d'une analyse du Co-pilote (`analyser`) ; à l'APPLICATION des modifications (props `onUsage` passées par `Editeur.jsx`, qui lit `nœud.projet_id`). Le Co-pilote n'écrit pas dans le texte : seuls ses lancements comptent. Le Dossier de création a une section « Usage d'outils d'IA dans Cursus » (tableau par outil, début du registre) ; table absente → « registre non disponible », table vide → « aucun usage enregistré ». Limites écrites dans le document : seulement les outils de Cursus, seulement depuis la mise en service, rien sur l'usage hors Cursus ; le registre est auto-déclaratif côté client (un utilisateur pourrait le contourner), donc indice, pas preuve. Vérifié : résumé (node), .docx généré avec registre simulé ; `vite build`. NON testé : insertion réelle (migration non exécutée), clic dans l'éditeur complet.

### Dictée : « Audio file might be corrupted or unsupported » (24/10/2026)
Cause probable : l'enregistrement MediaRecorder (webm/opus sans durée dans l'en-tête, ou mp4) était toujours étiqueté `audio/webm` / `dictee.webm` et envoyé tel quel à `gpt-4o-mini-transcribe`, qui le refuse parfois. Corrigé : le client convertit en WAV mono 16 kHz (`versWav16k`, `Editeur.jsx`) — repli sur l'original avec sa VRAIE extension si le décodage échoue ; `transcrire-audio` (**à REDÉPLOYER**) utilise le nom du fichier reçu et retente avec `whisper-1` si le premier modèle répond « corrupted/unsupported ». Un WAV 16 kHz mono pèse ≈ 32 Ko/s (≈ 10 Mo pour 5 min ; limite OpenAI 25 Mo). Vérifié : conversion d'un vrai enregistrement Chromium (micro simulé) → WAV valide. NON testé : appel OpenAI réel (cause non confirmée), Safari/Android. Sans redéploiement de la fonction, le client envoie un WAV étiqueté .webm (risque d'échec identique).

## « Vérifier le fond » = avis éditorial ; l'ancien outil devient « Vérifier les faits » (24/10/2026)
Retour de Joseph (captures : « Aucune affirmation factuelle ou chiffrée à vérifier » sur un extrait narratif) : « Vérifier le fond, c'est : regarde ce que j'ai écrit, dis-moi ce que tu en penses, ce qu'il y a lieu de changer, est-ce que ça tient la route ? Pas les valeurs factuelles chiffrées — ça, c'est de la forme. Le fond, c'est l'histoire, le récit. » J'avais décrit/construit « Vérifier le fond » (22/10) comme une vérification de faits : malentendu de ma part sur le mot. Corrigé SANS rien supprimer : l'ancien outil (recherche web, calculs, sources) est conservé tel quel sous le nom **« Vérifier les faits »** (`VerifierLeFond.jsx`, icône loupe + « 12 ») ; le NOUVEAU **« Vérifier le fond »** (`AvisSurLeFond.jsx` + `src/lib/avisSurLeFond.js`, icône loupe + coche) fait UN appel de lecture critique (sans web, `appelClaude` exporté de `correctionRapide.js`) : verdict « est-ce que ça tient la route », ce qui fonctionne, ce qui ne tient pas encore (cohérence, vraisemblance, point de vue, images, rythme, logique du propos), pistes, questions — chaque point cite un extrait exact, lectures présentées comme des lectures, aucune hypothèse sur l'auteur·ice, aucun fait tranché (renvoi vers « Vérifier les faits »), texte JAMAIS modifié. Chapitre > 30 000 car. : un avis par partie. Registre d'usage : `avis_fond` (nouveau) / `verifier_le_fond` (= faits) — la migration `2026-10-24-usage-ia-projet.sql` contient le correctif si la table existe déjà. Vérifié : analyse de la réponse (node), rendu du composant à 392 px avec réponse IA SIMULÉE (consigne et `thinking: disabled` bien envoyés), `vite build`. **NON testé : la qualité réelle de l'avis de l'IA** (appel réel non fait) — à juger sur le texte de Joseph (l'extrait « L'homme était assis… » : redondance « des décennies encore, le siècle dernier » à voir si repérée) ; si décevant, ajuster `construireConsigneAvis()` en premier.

### Propositions copiables / insérables + « Aucun texte à lire » (24/10/2026)
Retours de Joseph : (1) dans le Bilan de relecture, « ni tout refuser ni fermer » : à côté de ce que l'IA propose, des boutons pour COPIER ou INSÉRER dans le texte ; (2) « Vérifier le fond » doit repérer les redondances (« des décennies encore, le siècle dernier » = dictée, impossible de revenir en arrière) ; (3) capture « Aucun texte à lire ». Fait : l'IA ajoute en fin de ligne `⟹ « remplacement »` quand elle peut proposer une réécriture qui remplace EXACTEMENT l'extrait cité (bilan : FRAGMENTS/A_RETRAVAILLER/COHERENCE, jamais FAITS ; avis : FAIBLE/PISTES) ; `src/lib/propositions.js` (`separerProposition`, `remplacerDansLeTexte` : extrait cherché dans les segments de texte, UNE seule occurrence sinon « introuvable », une transaction → Ctrl+Z annule) + `RemarqueAvecProposition.jsx` (📋 Copier, ↪ Remplacer dans le texte). Les deux consignes (bilan et avis) demandent explicitement de chercher les REDONDANCES et reprises de l'oral. **Cause de « Aucun texte à lire » (reproduite)** : `lireParagraphes` ignore tout paragraphe contenant autre chose que du texte pur, notamment les SAUTS DE LIGNE (`<br>`, fréquents après dictée/collage) : un chapitre fait d'un paragraphe avec sauts de ligne donnait une liste VIDE. L'avis sur le fond utilise désormais `lireTexteComplet` (tolérant : sauts de ligne = retours à la ligne). **Pas corrigé** : Correction rapide et Vérifier les faits utilisent toujours `lireParagraphes` (ils appliquent des corrections par position) et saltent ces paragraphes (Correction rapide affiche le nombre d'« ignorés ») ; piste : traiter `<br>` comme « \n » (1 caractère = 1 position, les décalages restent corrects) puis revalider. Vérifié : analyse de la ligne, copie dans le presse-papiers, remplacement + Ctrl+Z, remplacement dans un paragraphe à sauts de ligne, lecture tolérante ; `vite build`. NON testé : l'IA réelle (respect du format `⟹`, qualité des remplacements).

## Note de conception DREM (24/10/2026) — AUCUN code, à valider
Joseph a soumis un brief (rédigé avec GPT) : « Évolution de CursAudit — détection des manuscrits à forte valeur de fond mais à reconstruction éditoriale majeure » (charge de reconstruction du lecteur, distinction complexité du contenu / pédagogique / rédactionnelle, parcours de traitement, démonstration avant engagement, garde-fous de fidélité), avec consigne explicite : **ne pas coder, d'abord une note de conception**. Livrée : `docs/note-conception-DREM.md`. Constats clés (vérifiés dans le dépôt) : les 30 critères actuels sont ÉPISTÉMIQUES (nature de l'énoncé), pas de lisibilité ; l'unité d'analyse (≈ paragraphe, ~1 475 par livre) est le mauvais grain ; le pré-audit approfondi a DÉJÀ `ampleur_reecriture`, `plan_intervention`, `exemples_concrets`, `a_preserver`. Reco : lentille « profil de lisibilité » dans le pré-audit (échantillon stratifié, 6 dimensions avec fréquences et exemples cités, pas de score chiffré, règle de déclenchement appliquée par le code) + parcours dans CursEdit (questions d'abord, original gelé, version de travail, contrôle de fidélité par entités). Les extraits du manuscrit cité par le brief n'ont PAS été reçus : la note porte sur la conception, pas sur le texte. Cinq points à trancher listés en fin de note.
**Révision de la note DREM (24/10/2026, suggestion de Joseph)** : la lentille « lisibilité » va dans l'**Aperçu gratuit** (`preaudit-global-cursaudit`, lecture du manuscrit ENTIER en un appel, aucun appel ni étape en plus) et non dans le pré-audit approfondi payant : si l'écriture est le problème, inutile de lancer pré-audit et audit. Garde-fous ajoutés à la note : citations vérifiées mécaniquement (substring exact), niveaux par chapitre → fréquences et règle DREM calculées par le CODE ; « porte, pas barrière » (avertissement fort, pas de blocage dur).
**Décision de Joseph (24/10/2026) sur le cas d'essai DREM** : pas de numérisation du livre papier ; si le client accepte il fournit le numérique, première analyse (Aperçu) OFFERTE, puis travail dans **CursEdit** (pas dans CursAudit). La phase 0 se valide d'abord sur des textes d'essai écrits pour l'occasion (triplets T1–T9). Voir la note, point 3 des décisions.
**Annexe DREM — examen d'une page réelle (24/10/2026)** : Joseph a fourni la photo d'UNE page du manuscrit du client (texte non reproduit dans le dépôt). Familles repérées : typographie (déterministe), accords, référents flottants (« il », « ce que », « certaines »), liens logiques implicites, tics et atténuateurs répétés, composition imprimée irrégulière. Décisions de conception : étape 0 mécanique dans CursEdit AVANT questions/structure ; **typographie française = option déterministe distincte** (la Correction rapide ignore volontairement la typo) ; compteur de répétitions sans IA ; Aperçu sur texte BRUT. Voir l'annexe de `docs/note-conception-DREM.md`.

## Étape 0 du parcours de reconstruction : « 🧹 Nettoyage mécanique » (24/10/2026)
Première pièce construite après la note DREM (« commence par l'étape 0 mécanique »). Bouton dans l'en-tête de l'éditeur (`Editeur.jsx`, sous « ⋯ » sur mobile) → `NettoyageMecanique.jsx` + moteur PUR `src/lib/nettoyageMecanique.js`. **AUCUNE IA.**
- **Typographie** : règles à cocher avec compteur et exemples avant→après. Cochées par défaut : points de suspension (`...`/`. . .` → `…` collé au mot), espaces multiples, espace avant `,` `.`, espace manquante après `, ; ! ?` entre deux lettres. Décochées par défaut (goût) : point final manquant, insécables à la française, guillemets droits → « », apostrophe droite → ’. Chevauchements : la règle prioritaire gagne. Plusieurs passes (3) car une règle en révèle une autre (« mot ,suite » → « mot, suite »). Application par SEGMENT de texte continu avec ses marques conservées (gras/italique OK), une transaction (Ctrl+Z annule), **instantané « Avant nettoyage mécanique » dans l'historique** juste avant. Fonctionne dans les paragraphes à sauts de ligne (`<br>`). Le libellé du bouton dit « au moins N » (l'aperçu compte la 1re passe).
- **Signalements jamais corrigés** : `..` isolés, ponctuation mêlée (`.. ;`), minuscule après `!`/`?`, ponctuation répétée.
- **Répétitions et rythme** : mots/phrases/longueur moyenne, phrases > 40 mots, **part de paragraphes d'une seule phrase** (signal des textes « par notes »), tournures qui reviennent (liste `TICS` : « en tout cas », « une certaine », « important »…, seuils 2 pour une expression / 4 pour un mot), mots répétés ≥ 3 fois en 40 mots (racine grossière : important/importante). **Repères non validés**, affichés comme tels ; ne modifient jamais le texte.
- La Correction rapide continue d'IGNORER la typographie (retour du 22/10) : les deux outils sont distincts.
- Vérifié : règles sur chaînes (node, idempotence sur 3 passes, pas de faux positif sur « 3,5 », « 10:30 », URL), puis composant dans un navigateur avec un vrai éditeur TipTap : texte avec gras + saut de ligne, application → gras conservé, point final ajouté, Ctrl+Z restaure exactement le HTML d'avant ; rendu à 392 px sans débordement. NON testé : sur un vrai chapitre, avec le contenu des notes de bas de page / images, sur téléphone réel. Limites connues : racine des mots grossière, liste de tics en français courant seulement, un guillemet impair laisse le paragraphe tel quel.
- Suite prévue (note DREM) : questions à l'auteur (référents flottants), cartographie, original gelé, version de travail, contrôle de fidélité — pas commencés.

## « 📷 Lire une photo » : photo de page → texte dans le chapitre (24/10/2026)
Demande de Joseph (démonstration devant un client sans fichier numérique : « je prends une photo de ces pages… ») : bouton dans l'en-tête de l'éditeur (`Editeur.jsx`, sous « ⋯ » sur mobile) → `LirePhoto.jsx` + `src/lib/lecturePhoto.js`. Flux : 1 à 4 photos (« Prendre une photo » avec `capture="environment"` ou « Choisir des images ») → redimensionnées côté client (plus grand côté ≤ 2000 px, JPEG 0,88, orientation EXIF respectée, `preparerPhoto`) → UN appel `claude-prox` par photo avec bloc image **base64** (comme le solveur Scrabble ; `appelClaude` de `correctionRapide.js` accepte désormais un paramètre `images`) → transcription **fidèle** (consigne : recopier fautes comprises, ne rien corriger/compléter, ignorer n° de page/en-têtes/texte du verso qui transparaît, `[?]` pour un mot illisible, `[passage illisible]`, `[AUCUN TEXTE]`) → écran de revue : photo (touchable pour agrandir) à côté d'une zone MODIFIABLE par page, compteur de `[?]` → insertion à la fin du chapitre (ou au curseur ; chapitre vide : remplace) en paragraphes, Ctrl+Z annule. La photo n'est PAS conservée ni téléversée (seul le texte entre dans le chapitre). Registre d'usage : outil `lecture_photo` (migration `2026-10-24-usage-ia-projet.sql` mise à jour : liste d'outils élargie).
- Vérifié : parsing de la transcription, redimensionnement réel (3000×4000 → 1500×2000), requête (bloc image JPEG base64, `thinking: disabled`, consigne « NE CORRIGE RIEN »), insertion dans un chapitre vide, usage lance/applique, Ctrl+Z, rendu à 392 px sans débordement (réponse IA SIMULÉE).
- **NON testé : la lecture réelle d'une vraie photo** (appel IA réel, abonnement requis) — fidélité de la transcription (tendance de l'IA à corriger en recopiant), photos de travers / ombrées / texte du verso visible, caméra Android réelle. À essayer d'abord sur 1–2 pages de Joseph avant toute démonstration client. Une page très chargée peut être coupée (`max_tokens` 4000) : l'écran le signale.
- Pistes non faites : détection de photo floue avant envoi, recadrage manuel, lecture d'une double page en une photo.

## « 📊 Profil de lisibilité » dans CursEdit (24/10/2026)
Suite de la note DREM (« construis le bouton profil de lisibilité » — l'évaluation manquante pour la démonstration photo). Bouton de l'en-tête de l'éditeur → `ProfilLisibilite.jsx` + `src/lib/profilLisibilite.js` (sélection ou chapitre ; lecture tolérante `lireTexteComplet` ; lecture seule, ne modifie JAMAIS le texte). Un appel `claude-prox` par partie de 30 000 car. (`thinking: disabled`).
- L'IA reçoit les paragraphes NUMÉROTÉS `[n]` et renvoie des observations `- [n] DIMENSION | « citation » | explication | A/B/C | oui/non` + `[[FOND]]`, `[[A_PRESERVER]]`, `[[QUESTIONS]]`. Six dimensions (syntaxique, référentielle, logique, contextuelle, structurelle, interprétative) ; A/B/C = contenu difficile / explication insuffisante / rédaction qui complique ; « oui/non » = une correction grammaticale suffirait-elle.
- **Le CODE, pas l'IA** : (1) vérifie que chaque citation figure dans le paragraphe `n` (sinon UNE seule fois ailleurs → ré-attribuée, sinon ÉCARTÉE et comptée) ; (2) niveaux par dimension = part de paragraphes touchés (0 absente, ≤ 15 % ponctuelle, ≤ 40 % fréquente, au-delà dominante — **repères non validés**) ; (3) orientation : 3 « reconstruction éditoriale approfondie recommandée » si ≥ 3 dimensions fréquentes/dominantes dont syntaxique ou référentielle, difficultés réparties (≥ 2 tiers du texte, texte ≥ 6 paragraphes) et ≥ 1/3 des observations non réparables par la grammaire ; 2 « révision de fond à envisager » ; 1 « corrections ponctuelles suffisantes ». **Extrait < 15 paragraphes : niveau 3 plafonné à 2** avec la mention « les observations vont dans le sens d'une reconstruction… à confirmer sur un extrait plus large » (une page ne prouve rien sur un livre).
- Écran : orientation + texte de restitution respectueux (formulation du brief), tableau des six dimensions avec citations vérifiées, origine de la difficulté (A/B/C), « Le fond » (« valeur potentielle à confirmer » si la formulation empêche de juger), « À préserver », **questions à l'auteur·ice** (copiables — le sens n'est jamais deviné), signaux objectifs sans IA (réutilise `analyserRepetitions` du Nettoyage mécanique), « Copier le compte rendu ». Registre d'usage : outil `profil_lisibilite` (migration mise à jour).
- Consigne : une écriture orale/télégraphique COMPRÉHENSIBLE n'est pas une difficulté ; pas de jugement sur l'auteur·ice ni de psychologie ; `[?]` d'une photo ignorés.
- Vérifié : analyse des lignes (une ligne mal formée ignorée), vérification de citations (citation inventée écartée), niveaux/orientation (node), composant dans un navigateur avec réponse IA SIMULÉE (numérotation `[n]` envoyée, orientation, plafonnement, écartées comptées, 392 px sans débordement). **NON testé : la qualité réelle de l'IA** (respect du format, justesse des observations, stabilité d'une lecture à l'autre) — à juger sur la page 133 et sur un vrai chapitre ; si décevant, ajuster `construireConsigneProfil()` en premier. Pas encore branché sur l'Aperçu gratuit de CursAudit (même moteur réutilisable).

### « 💾 Mémoriser cette intention » : faux « ✓ Mémorisé » (25/10/2026)
Retour de Joseph (capture) : le bouton annonçait « Mémorisé dans le Carnet d'idées » mais la liste « Mémoire » restait vide (« Rien d'enregistré »). Cause (lecture du code) : `mémoriserIntention` ignorait l'`error` renvoyée par `mémoireNarrativeAPI.créer` (même piège que `ajouterMémoireManuelle`, corrigé le 30/08/2026) et avalait toute exception ; le bouton affichait « ✓ » quoi qu'il arrive, et la note était ajoutée aux notes de la session même sans enregistrement. Corrigé : la fonction renvoie `{ ok, raison | note }`, le bouton n'affiche « ✓ Enregistré dans la Mémoire » que si la ligne existe, sinon « ⚠ Rien n'a été enregistré » + la raison ; échec journalisé (`journal_erreurs`, contexte `CopiloteIA:mémoriserIntention`). Libellé corrigé : la note va dans la table `memoire_narrative` (bouton « Mémoire »), PAS dans le Carnet d'idées. Le bouton résume TOUT le fil de la carte (analyse d'origine + échanges) en UNE note de statut « proposée ».
Cause réelle de l'échec de Joseph NON CONFIRMÉE : probablement la table `memoire_narrative` / ses règles RLS (`2026-08-30-memoire-narrative.sql` et `-rls.sql`) non exécutées ou refusant l'insertion — l'erreur exacte s'affichera désormais à l'écran. Vérifié : `vite build` seulement.

## « 🧭 Guide directif » à côté d'« Aide-moi à avancer » (25/10/2026)
Demande de Joseph (récit « d'un jet, sans plan » : description du projet qui dit de ne pas imposer de structure ; besoin de pouvoir être guidé à la demande une fois quelques chapitres écrits) : un bouton qui lance le mode guidé d'office, **avec la directive montrée et modifiable AVANT envoi**, conservable en base (« la base de données, on ne sait jamais »). `CopiloteIA.jsx` : bouton à côté d'« Aide-moi à avancer » → cadre avec la directive (`DIRECTIVE_GUIDE_PAR_DEFAUT` : prends la direction, 2-3 directions pour la suite avec ce qu'elles apportent/coûtent, distingue texte/intentions vs hypothèse, pas de psychologie) ; boutons Lancer · Enregistrer pour ce projet · Texte d'origine · Oublier l'enregistrée · Annuler. Rien n'est envoyé avant « Lancer ».
- « Lancer » envoie la directive, précédée de `[DIRECTIVE DE GUIDAGE]` (affichée « 🧭 Directive : … »), dans un fil dédié `guide:0` (même mécanique que les fils de cartes : texte actuel joint, persistance `dialogues_copilote`, bouton « Mémoriser cette intention »). Relancer ajoute au même fil ; replié au rechargement → lien « Rouvrir le dernier échange ».
- `promptDialogue` : nouvelle clause — un message marqué `[DIRECTIVE DE GUIDAGE]` PRIME sur « écrit d'un jet, ne pas imposer de structure » du contexte du projet. Les garde-fous de fond (interprétation vs fait, comparaison factuelle, pas de caractérisation inventée) restent dans le prompt système, donc NON supprimables en réécrivant la directive.
- Base : table `directives_copilote` (une ligne par compte + projet, RLS propriétaire), migration `2026-10-25-directives-copilote.sql` — **à exécuter par Joseph dans l'éditeur SQL de Supabase** ; `directivesCopiloteAPI` (`api.js`, lire / enregistrer / supprimer). Sans la migration, le Guide directif marche avec le texte par défaut ; « Enregistrer » affiche l'erreur réelle (et la journalise).
- NON testé : dans le navigateur (seul `vite build`), l'obéissance réelle de l'IA à la directive face à une description « d'un jet ».

### Plan du livre + chapitre précédent pour le Co-pilote (25/10/2026)
Retour de Joseph sur un essai : « peux-tu me proposer une intro qui tienne compte des chapitres précédents… » → le Co-pilote répondait (à raison) qu'il n'avait accès qu'au chapitre ouvert. Constat (code) : dans les fils (Aide-moi à avancer, Guide directif, cartes) il ne recevait NI sommaire, NI titres, NI contenu des autres chapitres ; `titrePartieParente` / `titresChapitresVoisins` ne servaient qu'à « Aide au démarrage ». Ajouté :
- `src/lib/planDuLivre.js` (PUR, testé) : `construirePlan(structure, idActif)` → `plan` (sommaire en texte, indenté, chapitre ouvert marqué ; notes d'une autre zone que « corps » ignorées ; fenêtre de 150 lignes max) + `précédent` (nœud de texte qui précède dans l'ordre de lecture, titre + HTML) ; `extraitPourJoindre(texte, "fin"|"tout")` (≈ 3 000 ou 12 000 caractères, début coupé et signalé). Calculé dans `App.jsx` (`planDuLivreActif`) et passé en props `planDuLivre` / `chapitrePrécédent`.
- Le plan (titres seulement, jamais de contenu) est ajouté au contexte des fils de discussion et d'« Aide-moi à avancer » via `contexteADNEtPlan` — volontairement SÉPARÉ de `contexteADN` (qui conditionne l'activation de « Aide au démarrage » : un plan ne doit pas la débloquer seul). Les autres onglets (Suggestions, Personnages, Références, Cohérence) ne reçoivent PAS encore le plan.
- Guide directif : choix « Joindre le chapitre précédent » (Non par défaut / sa fin / en entier) ; la pièce jointe est envoyée avec chaque message du fil `guide:0` (`pièceJointeRef`), donc coût en jetons à chaque message. Pas encore proposée pour « Aide-moi à avancer » ni les autres cartes.
- `promptDialogue` : règle « Ce que tu connais du livre » — texte du chapitre ouvert, plan (titres), chapitre précédent SI joint ; JAMAIS le contenu des autres chapitres (ne pas le deviner d'après un titre) ; si la demande l'exige, dire précisément ce qui manque et proposer de le fournir.
- Limite : le texte des chapitres de l'arbre est celui chargé / mis à jour par l'éditeur pendant la session ; pas de résumé automatique par chapitre (à valider par l'auteur·ice si ajouté un jour). Vérifié : calcul du plan (node), `vite build`. NON testé : dans le navigateur, la qualité réelle d'une introduction produite avec le chapitre joint.

## Corrections du Profil de lisibilité et du Co-pilote (25/10/2026, suite de l'essai « L'homme était assis… »)
Constats de Joseph sur un extrait de 1 paragraphe de fiction : le Profil donnait « Révision de fond à envisager » avec des niveaux « dominante (1 sur 1) », traitait la retenue narrative (« Il fixait un souvenir ») comme un défaut et posait une question citant « ce chalet » alors que le texte disait « du chalet » ; le Co-pilote diagnostiquait « un blocage de structure » et « tes idées t'arrivent en vrac » (psychologie de l'auteur·ice non écrite), inventait « un livre fermé », promettait « je mémorise » sans rien enregistrer. Corrigé :
- **Profil de lisibilité** (`profilLisibilite.js`, `ProfilLisibilite.jsx`) : (1) **seuil** `SEUIL_COURT = 5` paragraphes — en dessous, AUCUNE orientation (bandeau gris « extrait trop court »), les dimensions affichent « N points relevés » au lieu d'un niveau ; (2) **fiction** : choix « récit de fiction / essai, document, témoignage » (défaut = genre du projet, `typeProjet` passé par `App.jsx` → `Editeur.jsx`) ; en fiction la consigne dit que retenue, mystère, non-dit, ellipse, souvenir non expliqué, images = procédés narratifs et non défauts, et l'orientation « reconstruction approfondie » est plafonnée à 2 (`plafonneFiction`) ; (3) **citations des questions** : `verifierCitationsLibres` écarte toute question ou tout « à préserver » dont une citation « … » est introuvable dans le texte (morceaux coupés par « … » vérifiés séparément), compte les écartés ; `citationsIntrouvables` signale une citation fausse dans « Le fond » ; consigne : FOND n'attribue ni âge ni état non écrits, citations recopiées mot pour mot. Vérifié : node (cas « ce chalet » écarté, fiction/court), `vite build`. NON testé : qualité réelle de l'IA ; le seuil de 5 paragraphes est un repère non validé (un chapitre dicté en UN seul paragraphe n'aura donc pas d'orientation).
- **Co-pilote** (`CopiloteIA.jsx`) : (1) `PROMPTS.jeSuisBloqué` (« Aide-moi à avancer ») — nouvelle règle : le diagnostic porte sur LE TEXTE, jamais sur la personne (aucun état psychologique, manière de travailler ou « blocage » non exprimé), ne suppose pas qu'on est bloqué, ne décrit que ce qui est écrit ; reçoit désormais `RÈGLE_INTERPRÉTATION_VS_FAIT` (elle n'y figurait pas) ; consigne de brièveté (120-200 mots) REMPLACÉE par « complet et développé » (préférence de Joseph : réponse complète plutôt que courte) ; (2) `promptDialogue` — questions **numérotées avec numérotation continue** dans le fil, rappel des questions restées sans réponse ; **interdit de dire « je mémorise »** (renvoie au bouton 💾) ; réponses complètes. Les 4 autres onglets ne sont pas touchés.
- **« 💾 Mémoriser cette intention »** en deux temps : propose 1 à 4 notes (une par intention arrêtée PAR L'AUTEUR·ICE, rien d'ajouté, liste vide si rien n'est décidé) → zone de relecture (case à cocher, type modifiable, texte modifiable) → « Enregistrer » crée les notes en statut « validée » (l'auteur·ice les a relues) ; rien n'est enregistré avant. `mémoriserIntention(clé, contexte, notesÀEnregistrer?)` ; les cartes transmettent les arguments (`...a`). Échec partiel/total affiché avec la raison réelle. NON testé dans le navigateur (seul `vite build`).

### Plan du livre : cas d'une NOTE ouverte (note de cadrage) — bug corrigé (25/10/2026)
Retour de Joseph (« on tourne en rond ») : le Co-pilote répondait n'avoir « ni le sommaire, ni le chapitre précédent ». Cause : le nœud ouvert était une NOTE DE CADRAGE (zone `methodo`, enfant d'un chapitre) ; `construirePlan` ne listait que les nœuds de la zone « corps » et ne retrouvait donc pas le nœud actif (`position === -1`) → plan et chapitre précédent `null`. Corrigé (`planDuLivre.js`) : si le nœud ouvert n'est pas dans le plan, on le situe par son chapitre PARENT (ancêtre le plus proche présent dans le plan), la ligne du plan précise « la note ouverte, « … », est rattachée à ce chapitre », et le chapitre précédent est celui qui précède ce parent. Vérifié : node (note → plan + précédent trouvés, nœud inconnu → null), `vite build`. Leçon : tester chaque fonction de contexte avec un nœud d'une AUTRE zone que « corps ».

## Mise en forme « à la Word » dans CursEdit (28/10/2026)
Demande de Joseph (capture du ruban Word) : « je ne vois que les titres, pas de niveau Normal, aucune variante pour les caractères ; vérifie l'existant par comparaison à Word, ajoute ce qui est faisable ». Constat : la barre n'avait que six boutons Titre (H1–H6) qui basculaient, G/I/S, 5 couleurs de texte, surlignage, listes, citation, alignement ; **l'export Word ignorait en plus l'alignement, la couleur, les surlignages colorés** (seuls gras/italique/souligné/jaune passaient). Ajouté :
- `src/lib/miseEnFormeEditeur.js` (aucune nouvelle dépendance) : extensions `PoliceEtTaille` (attributs `fontFamily`/`fontSize` sur la marque `textStyle`, comme la couleur), `Indice`/`Exposant` (exclusifs), `MiseEnFormeParagraphe` (`lineHeight`, `indent` en crans de 1,27 cm sur paragraphes et titres) ; `changerCasse` (MAJUSCULES, minuscules, Première Lettre De Chaque Mot, début de phrase ; sur la sélection) ; listes `POLICES` (10, pile CSS stockée, la 1re famille = nom Word), `TAILLES_PT` (8 à 72), `INTERLIGNES`.
- Barre d'outils (`Editeur.jsx`) : sélecteur **Style** (Normal · Titre 1 à 6 · Citation) remplaçant les 6 boutons ; **Police**, **Taille**, A+/A−, **Aa** (casse), **Effacer la mise en forme** (marques + retour au style Normal + interligne), **barré**, **indice**, **exposant**, **retrait −/+** (listes : niveau), **interligne** ; sur mobile le sélecteur Style remplace le bouton H2 de la barre compacte, le reste est sous « Plus ».
- Export Word (`exportWord.js`) : relit les styles du HTML → police, taille (demi-points), couleur, surlignage coloré (trame), barré, indice/exposant, alignement (dont justifié), interligne, retrait (cm → twips). `paragraphesDepuisHTML` exportée (tests).
- Vérifié : dans un navigateur, avec l'éditeur réel (Supabase simulé) : style, police, taille, interligne, retrait, barré, effacer la mise en forme (HTML relu) ; commandes TipTap, aller-retour HTML, casse, et XML du .docx généré (`w:jc`, `w:line`, `w:ind`, `w:strike`, `w:vertAlign`, `w:sz`, `w:color`, `w:rFonts`, `w:fill`). NON testé : sur téléphone, ouverture du .docx dans Word lui-même, import .docx (mammoth) qui ignore toujours polices et tailles.
- **Pas fait (à proposer)** : galerie de Styles MODIFIABLES (changer police/taille/interligne de « Titre 1 » ou « Normal » pour tout le livre, comme les styles de Word) — chantier à part ; palette de couleurs complète (5 couleurs seulement) ; espacement avant/après paragraphe ; bordures/trame de paragraphe, effets de texte, tri A→Z, marques ¶ ; listes à plusieurs niveaux à l'export Word (un seul niveau) ; tableaux. Les polices s'affichent selon ce qui est installé sur l'appareil (sinon repli sur une police de la même famille).

## Galerie « 🎨 Styles » : styles modifiables du projet (28/10/2026)
Demande de Joseph (« go pour la galerie de styles modifiables ») : régler UNE fois police, taille, interligne, couleur, espacements, alignement, gras/italique de Normal, Titre 1 à 6, Citation (et titres de Partie/Chapitre/Scène à l'export Word) pour tout le livre, comme les Styles de Word.
- `src/lib/stylesProjet.js` (PUR) : `STYLES_PROJET`, `DEFAUTS` (reproduisent l'aspect actuel), `nettoyerStyles` (ne garde que les propriétés MODIFIÉES, valeurs valides, pile de police issue de `POLICES`), `cssDesStyles` (éditeur), `stylesPourDocx` / `runDepuisStyle` / `paragrapheDepuisStyle` (Word). Rien de modifié = éditeur et export inchangés.
- `GalerieStyles.jsx` (bouton « 🎨 Styles » de l'en-tête de l'éditeur) ; feuille `<style id="atelier-editeur-styles-projet">` injectée APRÈS les styles de base ; la mise en forme DIRECTE (police/taille posées sur un passage) l'emporte, comme dans Word.
- Base : table `styles_projet` (une ligne par compte + projet, RLS propriétaire), migration `2026-10-28-styles-projet.sql` — **à exécuter par Joseph** ; `stylesProjetAPI` (`api.js`). Sans la migration : « Enregistrer » affiche l'erreur réelle (et la journalise), l'export reste inchangé.
- Export Word (`exporterProjetWord(..., stylesProjet)`) : Normal → styles par défaut du document + propriétés des paragraphes ; Partie/Chapitre/Scène → Titre 1/2/3 Word ; Titre 1/2/3 du texte → Titre 4/5/6 Word ; Titre 4–6 et Citation appliqués aux paragraphes.
- Vérifié : `vite build` ; dans un navigateur, XML du .docx généré (espacement, interligne, alinéa, justifié, couleur, taille, police par défaut, style Heading2) et CSS généré. NON testé : l'éditeur complet (injection CSS, enregistrement réel), l'ouverture du .docx dans Word, téléphone.
- Pas fait : styles personnalisés NOUVEAUX (seuls les existants sont modifiables), import .docx qui ignore toujours les styles, listes.

### « 📄 Vue page » dans CursEdit (28/10/2026)
Demande de Joseph (capture de la règle de Word : « une grille permettant de limiter la page ») ; choix : page visible avec marges. Bouton « 📄 Vue page » à côté du choix de format (`Editeur.jsx`, bureau seulement, activé par défaut, mémorisé `cursus-vue-page`) : le texte s'affiche sur une feuille blanche ombrée (fond gris) dont la largeur de texte = `largeurPx` du format + marges `margePx` (celles de `FORMATS_PAGE` à l'export Word, DXA → px) ; limites de marge en pointillés (gauche, droite, haut, bas de la 1re page) ; les sauts de page existants restent. Désactivée en mode focus et sur mobile. Pas de règle graduée ni de curseurs de marge réglables (non demandé). Vérifié : `vite build` seulement ; NON testé visuellement (rendu, alignement des numéros de ligne dans la marge, saut de page recalculé).

### Retour sur le chapitre ouvert après F5 (28/10/2026)
Retour de Joseph : après une mise à jour de la page, il retombait sur la page de garde de CursEdit et devait rouvrir livre puis chapitre. `App.jsx` mémorise `{ vue, projetId, nœudId }` en `sessionStorage` (`cursus_position`, vues « editeur » et « projet » seulement ; `lirePosition` / `ecrirePosition`) et le restaure au chargement (espace CursEdit, hors lien `?jeu=`). Même durée de vie que le choix d'espace : nouvel onglet / navigateur rouvert = page de garde, comme décidé le 04/10/2026. Livre mémorisé introuvable → page de garde. Vérifié : `vite build` seulement ; NON testé dans le navigateur (F5 réel).
Même passage : Co-pilote PC sans plafond de largeur (la borne de 560 px est retirée, largeur mémorisée `cursus-largeur-copilote`) — PR #181 déjà fusionnée ; si la colonne reste limitée, vérifier que le déploiement est à jour (rechargement forcé).
Complément (28/10/2026) : règle graduée en cm au-dessus de la feuille de la « Vue page » (`RegleCm`, `Editeur.jsx`) — marges grisées, 0 au bord de la marge gauche, graduations au demi-cm, repères de marge ; lecture seule (marges = celles du format d'export, pas de curseurs de retrait réglables). Vérifié : `vite build` seulement ; NON testé visuellement.
Règle RÉGLABLE (28/10/2026, retour de Joseph : « on la voit mais elle n'est pas réglable ») : glisser les carrés du bas = marges gauche / droite (0,5 à 8 cm, texte ≥ 3 cm), le triangle du haut = retrait de première ligne (= `normal.alinea` de la galerie Styles, 0 à 5 cm). Aperçu en direct pendant le glissement, enregistrement au relâchement dans `styles_projet` (même table que la galerie : AUCUNE nouvelle migration, mais la migration `2026-10-28-styles-projet.sql` reste nécessaire), clé `page: { a4: { gauche, droite }, … }` PAR format (`stylesProjet.js` : `nettoyerPage`, `margesReglees`). L'export Word reprend ces marges gauche/droite (`exporterProjetWord`, cm → twips) ; marges haut/bas inchangées (celles du format). Échec d'enregistrement : message rouge au-dessus de la règle + `journal_erreurs` (`Editeur:règle`). Lecture seule / mobile : règle non réglable / absente. Vérifié : `vite build`, validation des marges (node) ; NON testé : glisser réellement à la souris / au doigt, export Word avec marges réglées.
Correction (28/10/2026, retour de Joseph : « avec le triangle cela devrait être la phrase ou paragraphe seulement ») : le triangle de la règle ne modifie plus l'alinéa du style « Normal » (donc de tout le livre) mais le retrait de PREMIÈRE LIGNE du/des paragraphe(s) sélectionné(s) : attribut `firstLine` (cm, `text-indent`) de `MiseEnFormeParagraphe`, commande `setPremiereLigne`, relu à l'export Word (`indent.firstLine`). Le triangle suit le paragraphe sous le curseur (position = retrait gauche + première ligne) ; sans réglage propre il montre l'alinéa du style Normal. Les marges (carrés) restent un réglage de PAGE. Vérifié : commande dans un vrai éditeur TipTap (un seul paragraphe modifié, aller-retour HTML, XML `w:firstLine`), `vite build` ; NON testé : glisser à la souris. Rappel : tant que `2026-10-28-styles-projet.sql` n'est pas exécutée, les marges ne s'enregistrent pas (« Could not find the table 'public.styles_projet' » ; après exécution, `NOTIFY pgrst, 'reload schema';` si l'erreur persiste).

### Règle complète à la Word : retraits, taquets de tabulation (28/10/2026)
Retour de Joseph (capture de la règle Word) : marges réglables directement sur le bord gris/blanc (plus de carrés), triangle de droite, repères de retrait (début de phrase vs reste du paragraphe vs paragraphe entier), « petits onglets noirs » = taquets de tabulation pour aligner une année ou un montant sans colonnes. `RegleCm` (`Editeur.jsx`) : bords des marges (page), ▽ première ligne, △ retrait gauche des lignes suivantes + rectangle (déplace les deux), △ droit, taquets (clic sur la règle = pose, type choisi par le bouton de gauche : gauche / centré / droit / décimal ; glisser = déplacer ; tirer hors de la règle = supprimer). Tout sauf les marges vaut pour le(s) PARAGRAPHE(S) du curseur : attributs `indent` (décimal, cm/1,27), `firstLine` (négatif = suspendu), `indentRight`, `tabs` (HTML `data-tabs="1.5l,10r"`) de `MiseEnFormeParagraphe`, commande `setMiseEnFormeBloc`. Touche Tab = nœud `Tabulation` (`span[data-tab]`, hors listes), largeur calculée par un plugin (`disposerTabulations`) pour tomber sur le taquet ; sans taquet, pas de 1,27 cm. Export Word : `w:tabs` + `w:tab`, `w:ind` (gauche, droit, première ligne, suspendu). Vérifié dans un navigateur : alignement exact (droit 10 cm, décimal 9 cm, centré 6 cm), aller-retour HTML, XML Word ; `vite build`. NON testé : la règle manipulée à la souris/au doigt dans l'éditeur complet, retours à la ligne autour d'une tabulation, tabulations dans des listes, import .docx (les tabulations Word ne sont pas relues).

## Ruban à onglets de CursEdit (28/10/2026) — chantier lancé par Joseph
Décision de Joseph (après l'inventaire des onglets de Word) : « créer les onglets avec un Accueil différent de celui de Word, où se placent les fonctions les plus utiles et celles qu'on choisit ; celles qu'on ne garde pas restent dans leur onglet d'origine » ; plan : (1) créer les onglets, (2) y insérer toutes les fonctions — faites ou non, avec leur niveau d'intérêt, (3) coder les fonctions manquantes du plus fort au plus faible.
- `src/lib/rubanCatalogue.js` (PUR) : `ONGLETS` (Accueil · Insertion · Mise en page · Références · Révision · Affichage · Aide), `FONCTIONS` (id, onglet, groupe, libellé, icône, `statut` fait / bientot, `priorite` fort / moyen / faible, aide), `EPINGLEES_PAR_DEFAUT`, `aVenirParOrdre()` = ORDRE DE RÉALISATION de l'étape 3. **Ce catalogue est la liste de référence** : pour coder une fonction « bientôt », passer son `statut` à « fait » ET ajouter son entrée dans `actionsRuban` (`Editeur.jsx`).
- `RubanEditeur.jsx` (bureau seulement ; mobile et mode focus gardent l'ancienne présentation) : l'Accueil contient la barre de mise en forme (toujours montée, masquée hors Accueil : elle écoute des événements) + « Presse-papiers », « Édition » et « Mes fonctions » = fonctions ÉPINGLÉES (📌 au survol d'un bouton dans n'importe quel onglet ; elles restent aussi dans leur onglet d'origine ; « Rétablir l'Accueil »). Épinglage et onglet courant mémorisés sur cet appareil (`localStorage` : `cursus-ruban-epinglees-v1`, `cursus-ruban-onglet`, `cursus-ruban-reduit`) — PAS en base (à faire si Joseph le demande, comme pour le Guide directif). Ruban réductible (▴).
- Fonction « à venir » : bouton grisé avec pastille de couleur (orange = fort, ambre = moyen, gris = faible), au clic message « arrive bientôt (intérêt …) ».
- `Editeur.jsx` : l'ancienne rangée de boutons de l'en-tête ne sert plus qu'au mobile (menu « ⋯ ») ; `lectureJSX` et `formatSelectJSX` sont partagés entre mobile et ruban ; « Image » (Insertion) et « Aide » / « Mode d'emploi » passent par des événements (`cursus-inserer-image`, `cursus-aide`, `cursus-mode-emploi`, écoutés par `BarreOutils` et `App.jsx`).
- Vérifié dans un navigateur (éditeur réel, Supabase simulé) : onglets, annonce d'une fonction à venir, ouverture de « Correction rapide », aucune erreur JS ; captures contrôlées. NON testé : épinglage au clic, Image / Aide / Mode d'emploi depuis le ruban, petite largeur d'écran (< 1100 px : les groupes passent à la ligne).
- Étape 3, ordre prévu (fort d'abord) : Rechercher/remplacer, Statistiques, Saut de page, En-têtes et numéros de page, Volet de navigation, Zoom, Commentaires, Comparer deux versions, Citation de la Bibliothèque + Bibliographie, Nouveautés, Envoyer un retour, Suivi des modifications (le plus gros) ; puis les « moyen » et « faible ».

## Registre des modèles d'IA + « 💬 Question rapide » (28/10/2026)
Décision de Joseph : le client choisit à tout moment le modèle ET l'« effort » (menu comme dans Claude : Opus/Sonnet/Fable/Haiku 5.5 ; Faible, Moyen — recommandé —, Élevé, Extra, Max) ; l'effort détermine la consommation de son quota ; peur que Cursus « se casse la figure » quand les fournisseurs changent leurs modèles (constat : noms de modèles écrits en dur dans 20 fichiers).
- **Table `modeles_ia`** (migration `2026-10-28-modeles-ia.sql`, **à exécuter par Joseph**) : id réel chez le fournisseur, libellé, `poids` dans le quota (Sonnet = 1 ; valeurs de départ PROVISOIRES à confirmer avec les tarifs), `visible` (proposé au client), `actif`, `recommande`, `credits_requis`, `remplace_par` (modèle de SECOURS). Changer de modèle = modifier des lignes (UPDATE), pas le code.
- **`claude-prox`** (à REDÉPLOYER) : (1) le verdict de quota est maintenant PONDÉRÉ par le poids du modèle (avant : tokens à plat côté serveur, pondérés seulement à l'affichage côté client → incohérent dès qu'on propose plusieurs modèles) ; (2) SECOURS automatique : modèle retiré / inconnu (404, erreur « model ») → essai de `remplace_par`, jusqu'à 3 tentatives, signalé dans la réponse (`x_cursus`) et dans `journal_erreurs` (`claude-prox:bascule-modele`) ; un modèle `actif = false` est contourné d'emblée ; (3) `usage_ia.modele` reçoit l'identifiant du REGISTRE. Table absente = comportement d'avant (poids 1, pas de secours). Pas de bascule d'un fournisseur à l'autre (changer de style d'IA dans un audit serait trompeur) — question restée sans réponse de Joseph.
- `src/lib/modelesIA.js` : `chargerModeles()` (table, repli `MODELES_PAR_DEFAUT`), `EFFORTS` (budget de réflexion en tokens : 0 / 0 / 2000 / 6000 / 14000, `max_tokens` associé), `parametresEffort()` (réflexion TOUJOURS explicite : `disabled` ou budget borné, cf. la cause « thinking » du 01/10/2026), choix mémorisé sur l'appareil (`cursus-ia-modele`, `cursus-ia-effort`), `consoRelative()`. `api.js` : `recupererConsommation` lit les poids dans `modeles_ia` (repli sur `POIDS_PAR_MODELE`, complété avec les 5.5).
- **Question rapide** (`QuestionRapide.jsx`, `src/lib/questionRapide.js`) : panneau ouvert par Ctrl+K, le ruban (Accueil › Assistance IA) ou le menu « ⋯ » du mobile ; menu modèle + effort, mode « De mémoire » (rapide, mention « à vérifier avant publication ») ou « Avec sources » (outil `web_search` ; sources affichées SEULEMENT si l'outil les a réellement renvoyées, sinon avertissement) ; le chapitre n'est PAS envoyé (seule la sélection, si l'auteur·ice coche « Joindre ») ; « En note de bas de page » = seule insertion possible, jamais automatique ; affiche « ≈ N tokens de votre quota » ; si le modèle refuse la réflexion avec budget, nouvelle tentative sans. Pas de registre `usage_ia_projet` (tokens déjà comptés par `usage_ia`).
- Vérifié dans l'éditeur réel (appel IA SIMULÉ) : ouverture Ctrl+K, menu, modèle/effort envoyés (`claude-haiku-5-5`, budget 2000, `max_tokens` 4500), mode sources (outil + lien), nouvelle tentative sans réflexion, avis de bascule, aucune erreur JS. **NON testé** : appel IA réel, les identifiants `…-5-5` chez le fournisseur (s'ils n'existent pas, le secours les remplace — à vérifier au premier essai), le budget de réflexion sur ces modèles, `claude-prox` redéployé (le code serveur n'a pas pu être exécuté ici), mobile.
- **Pas fait** : migration des 20 fichiers qui nomment encore un modèle en dur vers le registre (niveaux « rapide / standard / approfondi » au lieu de noms), jeu d'essais de non-régression avant d'adopter un nouveau modèle, veille sur la fin de vie des modèles, choix de modèle/effort pour le Co-pilote.

### Réglage de l'assistant IA : style, profils, réglage recommandé (28/10/2026)
Décision de Joseph : à l'ouverture on PROPOSE un réglage recommandé (déjà appliqué) ; on peut le modifier à ce moment-là, ou ne rien lire et y revenir plus tard — AUCUNE fenêtre bloquante. Le style (Concis / Équilibré / Détaillé) fait partie de ce réglage, avec le modèle et l'effort ; chaque outil n'applique que ce qu'il peut utiliser.
- Table `preferences_ia` (migration `2026-10-28-preferences-ia.sql`, **à exécuter par Joseph**) : une ligne par compte (`profil`, `modele`, `effort`, `style`, `consigne`), RLS propriétaire ; `preferencesIAAPI.lire/enregistrer` (`api.js`). Sans la migration : réglage mémorisé sur l'appareil seulement (`cursus-ia-modele/-effort/-style/-consigne`), aucun message.
- `modelesIA.js` : `STYLES` (directive ajoutée au prompt : concis = 3 à 5 phrases ; équilibré ; détaillé), `PROFILS` (Économe = Haiku/faible/concis, Équilibré = Sonnet/moyen/équilibré — RECOMMANDÉ —, Approfondi = Opus/élevé/détaillé ; le profil ne fige aucun identifiant : le modèle est retrouvé dans le registre `modeles_ia`), `reglageRecommande()`.
- `QuestionRapide.jsx` : ordre de lecture du réglage = compte, sinon appareil, sinon recommandé. Dans ce dernier cas un bandeau « Assistant recommandé : … Il est déjà appliqué — Garder / Modifier » s'affiche ; le réglage est retenu dès qu'on clique « Garder » OU qu'on pose une question sans y toucher. Menu : modèle, Effort ›, Style › (+ « Ma consigne personnelle », 500 car., enregistrée à la sortie du champ), Profils ›. Toute modification est enregistrée (appareil puis compte) et décoche le profil (« Personnalisé »).
- `questionRapide.js` : le prompt = règles de fond d'abord (ne pas inventer, signaler le douteux), puis la directive de style, puis la consigne personnelle précisée comme NE REMPLAÇANT AUCUNE règle de fond.
- Seule la Question rapide applique le réglage pour l'instant ; Co-pilote, Correction rapide et audits (formats de réponse stricts : modèle et effort seulement, pas le style) pas encore branchés.
- Vérifié dans l'éditeur réel (IA et supabase simulés) : bandeau, réglage recommandé retenu après une question (appareil + tentative d'enregistrement en base `preferences_ia`), style et consigne dans le prompt, profil Économe → `claude-haiku-5-5`, effort faible (`max_tokens` 700), aucune erreur JS. NON testé : enregistrement réel en base (migration non exécutée), lecture depuis un autre appareil, mobile.

## Aide contextuelle dans le Centre d'aide (28/10/2026) — première version
Demande de Joseph (« à quoi sert ce bouton ? », réponses retenues dans une liste). Décisions retenues : liste COMMUNE validée par lui, pointeur de bouton (pas de capture d'écran), appel IA seulement si aucune réponse connue.
- `AideFAQ.jsx` : champ « Posez votre question » → `chercherReponses` (`src/lib/aideContextuelle.js`, correspondance par racines de mots sur FAQ fixe + réponses VALIDÉES, SANS IA, gratuit) ; sinon « 🤖 Demander à l'assistant » (Haiku, effort faible, `thinking: disabled`, tokens décomptés du quota via claude-prox) dont le prompt contient la liste des fonctions du ruban (`FONCTIONS`, « PAS ENCORE DISPONIBLE » signalé) et l'interdiction d'inventer un bouton.
- « 👆 Pointer un bouton » (`PointeurBouton.jsx`, rendu par portail car la fenêtre est masquée pendant le pointage) : le clic désigne l'élément sans rien déclencher (Échap annule) ; seul son libellé (aria-label/title/texte) part à l'IA, jamais le contenu du livre (éléments dans `.ProseMirror` ignorés).
- « 👍 Utile — proposer pour la liste » → table `aide_faq` (migration `2026-10-28-aide-faq.sql`, **à exécuter par Joseph**) en statut « proposee » ; seul `joseph.pioggia@gmail.com` (RLS sur l'e-mail du jeton) valide / modifie / rejette, dans la section « À valider » du Centre d'aide (visible pour lui seul). Tant que la migration n'est pas exécutée : FAQ fixe + assistant fonctionnent, la proposition affiche l'erreur.
- Vérifié dans un navigateur (Supabase et IA SIMULÉS, 392 px) : recherche, aucune réponse, pointage (clic non déclenché, fenêtre masquée puis rétablie), requête IA (modèle, élément et fonctions dans le prompt), proposition enregistrée. NON testé : IA réelle, section « À valider » (compte de Joseph), modèle `claude-haiku-5-5` chez le fournisseur.
- Pas fait : capture d'écran, FAQ par auteur·ice, i18n anglais de ces textes, l'assistant ne connaît que le ruban : pour un autre écran il doit le dire.

### Boutons « Aide » = fenêtre « Question rapide » (28/10/2026)
Retour de Joseph : ne pas devoir connaître le raccourci Ctrl+K ; cliquer sur « Aide » (barre du haut, tiroir mobile, onglet Aide du ruban) ouvre la MÊME fenêtre que Ctrl+K. `App.jsx` rend `QuestionRapide` (sans éditeur : pas de « En note de bas de page ») pour `aideOuverte` ; le Centre d'aide (FAQ, pointeur de bouton, assistant d'aide) reste accessible par le bouton « ❓ Aide sur Cursus » de cette fenêtre (`onAide`, état `centreAideOuvert`). Dans l'éditeur, Ctrl+K garde l'insertion en note. Vérifié : `vite build` seulement ; NON testé dans le navigateur.

### Secours de modèle : la vraie cause est maintenant journalisée (28/10/2026)
Constat de Joseph (capture de Question rapide) : « le modèle demandé était indisponible : claude-sonnet-5 a été utilisé » alors que son menu Claude liste bien Sonnet 5.5, Opus 5.5, Haiku 5.5, Fable 5.1 — les identifiants du registre sont donc probablement corrects ; le secours se déclenche sur une erreur du fournisseur dont le message n'était PAS conservé (hypothèses non vérifiées : paramètre de réflexion refusé par ce modèle, accès de la clé API, identifiant d'API différent du nom du menu). `claude-prox` (**à REDÉPLOYER**) ajoute au journal `claude-prox:bascule-modele` le statut + le message réel du fournisseur ; à lire dans « Journal des erreurs » après un nouvel essai avant de toucher au registre.

### Guide directif : refus « row-level security » sur `directives_copilote` (28/10/2026)
Le Journal des erreurs montre un refus 42501 à l'enregistrement d'une directive (25/10/2026). Relecture : `directivesCopiloteAPI.enregistrer` (upsert avec `user_id` du compte) et la migration d'origine sont corrects ; la cause la plus probable est un état de la base différent du script (exécution partielle, règles manquantes) — NON confirmée (pas d'accès à la base). `2026-10-28-directives-copilote-rls.sql` (idempotent, **à exécuter par Joseph**) recrée la table si besoin et remplace les 4 règles, puis liste celles en place ; si l'erreur persiste après ça, relire le résultat de la dernière requête et le coller ici.

## Scènes intimes : conseiller sans censurer, et dire quand l'IA décline (28/10/2026)
Retour de Joseph (réponse collée d'une IA : « je ne peux pas écrire du cru… ») : un conseil sur une scène intime de son livre ne doit pas se heurter à un refus déguisé. Constat (recherche dans les consignes du Co-pilote, de la Question rapide, de la Correction rapide et de l'Avis sur le fond) : AUCUNE consigne de Cursus ne parle de contenu sexuel — ce refus vient du fournisseur de l'IA, pas de Cursus, et Cursus ne peut pas lever les limites du modèle.
- `src/lib/scenesIntimes.js` : `RÈGLE_SCENES_INTIMES` (auteur·ice majeur·e, son livre ; rôle = CONSEILLER sur le texte fourni — registre, rythme, tension, point de vue, cohérence —, ne pas juger ni moraliser ; si on lui demande de PRODUIRE une scène explicite et qu'il ne peut pas, le dire en une phrase puis aider sur le reste ; jamais un refus présenté comme un conseil ; seule limite absolue : aucun contenu sexuel impliquant un mineur). Injectée dans les 5 prompts du Co-pilote (suggestions, personnages, cohérence, Aide-moi à avancer, fil de dialogue), la Question rapide et l'Avis sur le fond (PAS encore dans la Correction rapide, le Profil de lisibilité ni les audits CursAudit).
- `detecterRefus(texte, stopReason)` : heuristique prudente (formules de refus en français/anglais, `stop_reason` « refusal ») → bandeau ambre « L'IA semble avoir décliné… collez votre scène et demandez un AVIS plutôt qu'une réécriture » sous la réponse (fil du Co-pilote et Question rapide). Jamais une certitude : faux négatifs possibles (refus formulé autrement), faux positifs rares.
- Non fait, décision de produit à part : brancher un autre fournisseur de modèles aux règles plus permissives (responsabilité de l'éditeur, conditions des fournisseurs, vérification de l'âge des clients).
- Vérifié : détecteur sur un vrai refus et un vrai conseil (node), `vite build`. NON testé : comportement réel de l'IA avec la nouvelle consigne (appel réel), rendu du bandeau dans le navigateur.

## Rechercher / remplacer (28/10/2026) — étape 3 du ruban, 1re fonction « fort »
Demande de Joseph (« passe à Rechercher / remplacer »). Le ruban l'annonçait « bientôt » (`rubanCatalogue.js` : maintenant `fait`). Accès : ruban (Accueil › Édition), **Ctrl+F / Ctrl+H** (détournent la recherche du navigateur dans l'éditeur ; la sélection courte devient la requête), menu « ⋯ » du mobile.
- `src/lib/rechercheTexte.js` (PUR, testé en node) : recherche de TEXTE littéral (pas d'expressions régulières), options casse / mot entier / accents significatifs (par défaut casse et accents ignorés : « ete » trouve « été ») ; `plier` garde la longueur (un caractère → un caractère) ; `remplacerDansHtml` réécrit les nœuds de texte d'un HTML (mise en forme, images, notes intactes) et COMPTE à part les occurrences à cheval sur une mise en forme (« chat » dont « at » est en gras) : jamais remplacées en silence, signalées « à faire à la main ».
- `src/lib/rechercheEditeur.js` : extension TipTap `RechercheDansTexte` (surlignage jaune, la courante en orange, sans modifier le document ; occurrences cherchées par bloc, jamais à travers deux paragraphes ni à travers une note / tabulation), `remplacerUne` / `remplacerToutes` (une transaction, marques gras/italique du texte remplacé conservées).
- `RechercheRemplacement.jsx` : panneau flottant NON bloquant. « Ce chapitre » : ◀ ▶ (Entrée / Maj+Entrée), Remplacer, Tout remplacer, bouton « ↩ Annuler ce Tout remplacer » (Ctrl+Z reste dans le champ de saisie tant que le focus y est). « Tout le livre » : liste par chapitre avec extraits, clic = ouvre le chapitre avec le surlignage ; corps du livre seulement par défaut (case « + réserve, notes, brouillons ») ; « Tout remplacer dans le livre… » avec confirmation (nombre d'occurrences et de chapitres) ; **chaque chapitre modifié est d'abord enregistré dans son historique** (`versions_noeuds`, « Avant remplacement « a » → « b » — titre »), le chapitre ouvert passe par l'éditeur, les autres par `écrireAutreNœud` (App.jsx : base + état local) ; échecs listés par chapitre dans le message.
- Vérifié dans l'éditeur réel (Supabase simulé) : surlignage et compteur (5 occurrences), mot entier (3), accents (2 / 1), remplacement unique et total (gras conservé, « chats » / « chaton » intacts en mot entier), annulation, recherche dans le livre (corps seul, puis avec brouillons), remplacement dans le livre (2 chapitres, 1 occurrence à cheval signalée), Ctrl+H avec sélection préremplie, Entrée / Échap, 392 px sans débordement (`scrollWidth == innerWidth`), aucune erreur JS.
- NON testé : base réelle (instantanés dans `versions_noeuds`, écriture d'autres chapitres), gros livre (centaines de chapitres : chaque recherche relit tous les chapitres déjà chargés en mémoire, sans appel réseau), clavier virtuel mobile, lecture seule, remplacement dans les titres de listes imbriquées. Pas de remplacement dans les titres de chapitres de l'arbre ni de recherche dans les notes de bas de page (nœuds « note » : traités comme un séparateur).
- Étape 3, suite : Statistiques, Saut de page, En-têtes et numéros de page, Volet de navigation, Zoom, Commentaires, Comparer deux versions…

### Rechercher / remplacer : titres et notes de bas de page (30/10/2026)
Retour de Joseph : « il ne cherche que les mots dans les textes » — dans « Tout le livre », ni les TITRES des chapitres / parties ni les NOTES de bas de page n'étaient cherchés.
- **Titres** : la liste montre « Titre : … » avec l'extrait ; « Tout remplacer dans le livre » renomme aussi les titres (`onRenommerNoeud` → `renommerAutreNœud` dans `App.jsx` : base + état local). **Aucun historique pour les titres** (seuls les textes ont des instantanés) : la confirmation affiche donc chaque « avant → après » ; un titre qui deviendrait vide n'est pas modifié (signalé). Le titre du chapitre ouvert est cherché et renommé de la même façon.
- **Notes de bas de page** : une note = UNE occurrence (tous ses « chat » remplacés d'un coup), dans le chapitre (surlignée comme un bloc, sélectionnée par ◀ ▶, remplacée par `setNodeMarkup`) comme dans le livre (« Note : … » dans la liste). PIÈGE : l'éditeur écrit le texte d'une note DEUX fois, `data-texte` (affichage) ET `texte` (relu au rechargement par TipTap) — `remplacerDansHtml` doit mettre à jour LES DEUX, sinon le remplacement est perdu à la réouverture du chapitre (`ecrireTexteNote`, `rechercheTexte.js`).
- Message de fin : « N remplacements dans M chapitres (dont K dans des titres) ». Vérifié dans l'éditeur réel (Supabase simulé) : chapitre (3 occurrences dont 1 note, navigation, remplacement, annulation), livre (7 occurrences sur 3 chapitres : titres, notes, textes ; « chaton » intact en mot entier ; deux attributs de note à jour), aucune erreur JS. NON testé : base réelle (renommage), très gros livre.

### Recherche dans le livre : présentation « volet de navigation » (30/10/2026)
Retour de Joseph (capture du volet Navigation de Word : « 9 résultats », onglets Titres / Pages / Résultats). « Tout le livre » (`RechercheRemplacement.jsx`) affiche maintenant le total en gras (« N résultats · M chapitres ») et trois volets dans la même colonne : **Titres** (tous les chapitres/parties, indentés, avec leur nombre de résultats, grisés à 0), **Pages** (chapitres avec résultats, « Pages x–y » ESTIMÉES : ≈ 1 800 caractères par page, chapitres mis bout à bout — Cursus n'a pas de pagination réelle avant l'export, c'est écrit dans le volet), **Résultats** (l'ancienne liste avec extraits). Clic = ouvre le chapitre. Vérifié : `vite build` seulement ; NON testé dans le navigateur. Pas de page réelle par résultat (granularité = chapitre).

## « 📲 Installer Cursus » (30/10/2026)
Demande de Joseph : lui et ses utilisateurs arrivent par Firefox sur cursus.pro et doivent retrouver l'appli sur l'écran d'accueil. Cursus était DÉJÀ une PWA installable (`manifest.json`, icônes, `sw.js` minimal sans cache — volontaire, pas de `vite-plugin-pwa`) ; il manquait seulement de le dire. `InstallerCursus.jsx` : bouton sur l'écran de choix d'espace (vu à chaque visite) et dans le tiroir mobile. Chrome/Edge/Samsung : `beforeinstallprompt` → installation en un clic. **Firefox et Safari n'ont pas cet événement** : fenêtre avec les étapes du menu (Firefox Android : ⋮ → Installer ; iPhone : Partager → Sur l'écran d'accueil). **Firefox pour ordinateur ne sait pas installer une appli web** : la fenêtre le dit et propose marque-page / onglet épinglé / Chrome ou Edge. Bouton masqué si l'appli tourne déjà installée (`display-mode: standalone`). Vérifié : `vite build` seulement ; NON testé sur un vrai téléphone ni dans Firefox (libellés des menus d'après la documentation connue, peuvent varier selon la version).

## Règle permanente : alimenter le mode d'emploi (31/10/2026)
Décision de Joseph : « chaque fois qu'on a une nouvelle modalité, fonctionnalité ou chose à connaître pour utiliser le produit, mets-le en mémoire pour servir dans le mode d'emploi ». **À chaque modification qui change ce que l'utilisateur·ice voit ou doit savoir, ajouter une entrée dans `docs/a-integrer-au-mode-emploi.md`** (où le trouver, ce que ça fait, limites), dans le MÊME commit. Ne pas réécrire `docs/mode-emploi.md` / `ModeEmploi.jsx` à chaque fois : ce fichier est la file d'attente, à vider quand Joseph demande une mise à jour du mode d'emploi (déplacer alors les entrées sous « Déjà intégré »).

### Saut de page (31/10/2026) — ruban, fonction 1 sur 29 (`docs/liste-attente.md` #7)
Nœud TipTap `SautDePage` (`miseEnFormeEditeur.js` : bloc atomique `div[data-saut-page]`, commande `insererSautDePage`, raccourci Ctrl+Entrée), trait pointillé « SAUT DE PAGE » (CSS dans `Editeur.jsx`), bouton Insertion › Pages (`actionsRuban.saut_page`), export Word : `paragraphesDepuisHTML` produit un paragraphe `PageBreak`. Vérifié : insertion entre deux paragraphes dans un vrai éditeur TipTap, aller-retour HTML identique, 3 paragraphes à l'export, aucune erreur JS, `vite build`. NON testé : ouverture du .docx dans Word, sélection / suppression à la souris, mobile (pas de bouton dans le menu ⋯), import .docx (les sauts Word ne sont pas relus), Vue page (le saut n'y recalcule pas la hauteur de page).

### En-têtes et numéros de page (01/11/2026) — ruban, fonction 2 sur 29 (`docs/liste-attente.md` #7)
`src/lib/entetesPages.js` (PUR : `nettoyerEntetes`, `composerZones`, variables `{titre}` `{page}` `{pages}`) ; `EntetesPages.jsx` (fenêtre, bouton Mise en page › En-tête et pied de page) ; réglages dans la ligne `styles_projet` du projet, clé `entetes` (`nettoyerStyles` la conserve — AUCUNE nouvelle migration, mais `2026-10-28-styles-projet.sql` reste nécessaire). Export (`exportWord.js`) : si réglé, DEUX sections — page de titre + sommaire sans en-tête ni pied, puis le livre avec `Header`/`Footer`, numérotation qui repart à 1 (`pageNumbers.start`), `{pages}` = `TOTAL_PAGES_IN_SECTION` (hors titre et sommaire) ; sinon une seule section, export inchangé. Vérifié : XML du .docx généré dans un navigateur (sans réglage : 1 section, aucun en-tête ; avec : 2 sections, redémarrage à 1, champs PAGE / SECTIONPAGES, texte d'en-tête), fenêtre rendue à 390 px (aperçu, aucun débordement), `vite build`. NON testé : ouverture du .docx dans Word lui-même (mise à jour des champs, table des matières sur deux sections), enregistrement réel en base (migration), mobile (bouton du ruban seulement : pas d'entrée dans le menu ⋯). Pas fait : pages paires/impaires différentes, titre du chapitre courant (champ STYLEREF), chiffres romains.

## « 🧭 Questionnaire de démarrage » enfin construit (01/11/2026)
Retour de Joseph (nouveau livre) : le questionnaire ne s'affichait pas à la création et le bouton ne faisait rien. **Cause** : `QuestionnaireIntention.jsx` était depuis le 23/08/2026 une coquille VIDE (`return null`, voir l'ancien en-tête) — le vrai composant n'avait jamais été reconstruit, alors que `App.jsx` (création + rappel), `banque_questions` (67 lignes dont 11 de niveau 1) et `reponses_questionnaire` existaient. Joseph a fourni la banque (`cursus-banque-questions.md`, extraite de Supabase le 01/11/2026).
- `src/lib/questionnaireDemarrage.js` (PUR) : `ORDRE` (la table n'a pas de colonne d'ordre), `OPTIONS` (listes de choix pour Q009, Q009b, Q010, Q024, Q026 — **ces listes ne sont PAS dans la table : propositions de Claude, à valider par Joseph**, chaque question accepte aussi « Autre (précisez) »), `genre()` (choix / multiple / liste / long / court d'après `type_reponse`), `estQuestionActive` (**Q009b n'est posée que si Q009 inclut « Roman »**), `estComplet`.
- `QuestionnaireIntention.jsx` : une question par écran, barre de progression, reprise à la première question sans réponse, enregistrement à chaque « Suivant » (`reponsesQuestionnaireAPI` dans `api.js` : lire puis update OU insert, retente sans `user_id` si la colonne n'existe pas — le schéma exact de `reponses_questionnaire` n'est pas dans le dépôt), « Plus tard » = ferme sans rien perdre, erreurs journalisées (`QuestionnaireIntention:chargement` / `:enregistrer`). Réponse stockée `{ valeur: "texte" }` (choix multiples séparés par « ; ») — c'est ce que lit `chargerContexteADN` (CopiloteIA).
- `App.jsx` : (1) le calcul « questionnaire complet » exclut Q009b pour un livre qui n'est pas un roman (avant : le rappel ne pouvait jamais disparaître) ; (2) « Plus tard » / « Terminer » mémorise le projet (`rappelRefusé`, session) : plus de réapparition en boucle ; le bouton 🧭 rouvre toujours. L'ancien `src/components/App.jsx` n'est plus importé (copie périmée).
- Points de la note de Joseph NON traités : Q002/Q007/Q008 en niveau 3, branchement des déclencheurs des questions de niveaux 2 et 3 (Q015/Q016/Q019 « Obligation » : personnes réelles) — aucun écran pour les niveaux 2 et 3 ; piste : proposer le niveau 2 (8 questions) après le niveau 1. Rien n'a été modifié en base.
- Vérifié (navigateur, Supabase simulé à 390 px) : 10 questions, progression, Q009b qui apparaît après « Roman », écritures envoyées, « Plus tard », aucun débordement, `vite build`. NON testé : enregistrement réel (colonnes / RLS de `reponses_questionnaire` inconnues), lecture réelle de `banque_questions` avec un compte (le soupçon « RLS renvoie 0 ligne » de la note reste à vérifier : l'erreur s'afficherait alors dans la fenêtre et dans le Journal des erreurs).

### Questionnaire : suites « affinage » et « personnes réelles » (01/11/2026)
Analyse (demandée par Joseph) des niveaux 2 et 3 de `banque_questions` : ce sont des précisions à aborder à des MOMENTS précis (colonne `declencheurs`, texte libre que RIEN ne lit dans le code). Classement en 6 groupes (voir la conversation) ; **construits : groupe 1 (« affinage », niveau 2 : Q004, Q006, Q011, Q012, Q020, Q023) et groupe 4 (« personnes », niveau 3 « Obligation » : Q015, Q016, Q019)**. Pas construits : groupe 2 (selon le type de texte : Q013, Q014, Q201–Q206), groupe 3 (questions de passage), groupe 5 (réglages de l'IA), Q305–Q307 (passage : droit d'auteur, consentement), et le moteur de déclenchement + stockage par passage (demande une table `reponses_contextuelles`, non créée).
- `questionnaireDemarrage.js` : `SERIES` (base / affinage / personnes), `IDS_CONTEXTE` (le Co-pilote lit maintenant les réponses des trois séries), `estQuestionActive` (Q009b si « Roman » ; **Q016 et Q019 seulement si Q015 ≠ « Non »**), `personnesReellesProbables` (Q009 « Témoignage / récit de vie », ou Q009b « faits réels » / « (auto)biographique » ; jamais pour « pure fiction »), `seriesProposees`. Listes de choix de Q011, Q012, Q020, Q015, Q016, Q019 : **propositions de Claude, à valider**.
- `QuestionnaireIntention.jsx` : après la base (ou directement si elle est déjà complète) un écran propose les suites (compteur « n / total », Commencer / Continuer / Revoir) ; mention « Garde-fou… ce n'est pas un avis juridique » sur Q015/Q016/Q019 ; jamais bloquant. `CopiloteIA.jsx` (`chargerContexteADN`) lit base + affinage + personnes.
- Vérifié (navigateur, Supabase simulé, 390 px) : écran des suites, série « personnes » proposée pour « faits réels », Q015 sans champ « Autre », « Non » → Q016/Q019 sautées, « Oui » → 3 questions, réponses envoyées, aucun débordement, `vite build`. NON testé : enregistrement réel (schéma de `reponses_questionnaire` inconnu), usage par le Co-pilote (prompt réel).

#### Q016 = LISTE de personnes (01/11/2026, retour de Joseph : « quand il y en a plusieurs il manque la possibilité de rajouter un personnage »)
Q016 n'est plus un choix unique : une ligne par personne (nom tel qu'il figure dans le livre + statut Nom réel / Pseudonyme / Personnage composite), boutons « + Ajouter une personne » et ✕. Réponse stockée en texte, une ligne `Nom — Statut` (`parsePersonnes` / `joindrePersonnes`, `questionnaireDemarrage.js`) — lisible telle quelle par le Co-pilote ; l'ancienne réponse à choix unique (« Pseudonymes »…) est reprise comme une ligne sans nom. Limite : Q019 (risques juridiques) reste UNE réponse pour tout le livre, pas par personne. Vérifié (navigateur, Supabase simulé) : ajout, retrait, reprise de l'ancienne réponse, valeur écrite, 390 px ; `vite build`.


### Export du questionnaire de démarrage (01/11/2026)
`src/lib/exportQuestionnaireDemarrage.js` (`construireSections` pur, Word / texte / JSON) ; boutons dans l'écran des suites de `QuestionnaireIntention.jsx`. Aucun import dans CursAudit (non demandé précisément : à confirmer avec Joseph). Vérifié : `vite build` + test node de `construireSections` seulement ; téléchargement NON testé dans le navigateur.

### Questionnaire : choix multiples + « Autre » cumulable (01/11/2026)
Retour de Joseph (export : « Réflexive Inquiétante Tendre » en une ligne) : Q020 était à choix unique et taper dans « Autre » effaçait le choix coché. Q020/Q019/Q010 forcés en `multiple` (`genre()`), et pour tous les choix la valeur = options cochées + texte libre séparés par « ; » (`composer`, espaces non rognés). Vérifié : `vite build` seulement ; NON testé dans le navigateur.

### Co-pilote : le passage marqué (surlignage gris) n'était pas envoyé dans le fil (01/11/2026)
Retour de Joseph : il avait marqué un passage avec le surlignage gris « à analyser » et demandé de reconstruire le dialogue de cette partie ; le Co-pilote répondait ne voir aucun marquage et posait des questions. Cause : le fil de dialogue (`CopiloteIA.jsx`, envoi d'un message) n'envoyait que `extraireTexte(texteActif)` (texte brut, mise en forme supprimée) — jamais les fragments marqués, que seul le bouton « Analyser » utilisait. Corrigé : bloc « PASSAGE MARQUÉ PAR L'AUTEUR·ICE » ajouté à chaque message du fil (`extraireTexteMarquéAnalyse`), règle dans `promptDialogue`. Pas fait : les autres entrées (Aide-moi à avancer, Guide directif…) n'envoient pas non plus le marquage; le surlignage d'une autre couleur n'est pas reconnu. Vérifié : `vite build` seulement; NON testé avec l'IA réelle.

### Ruban : « Mes fonctions » réordonnables, règle collée, hauteur plafonnée (02/11/2026)
Retour de Joseph (capture PC à 120 %) : « il manque les règles et la possibilité de changer les icônes de place ». La règle existait mais était dans la zone défilante (`position: absolute` dans la feuille) : sortie de l'écran dès qu'on défilait, et le ruban (3 rangées + Mes fonctions sur 2 rangées) ne laissait qu'une ligne de texte. Corrigé : règle dans un conteneur `position: sticky` (`Editeur.jsx`), ruban plafonné à `38vh` avec défilement interne (`RubanEditeur.jsx`), « Mes fonctions » : ◀ ▶ au survol + glisser-déposer HTML5 (ordre mémorisé comme l'épinglage, `localStorage`). Vérifié : harnais Playwright isolé (sticky sur une maquette de la structure, ruban seul : flèche et glisser-déposer) ; PAS dans l'éditeur complet. Pas fait : réordonner les boutons de la barre de mise en forme (G, I, S…), ni les groupes d'un onglet.

### Ruban : « Rétablir l'Accueil » dans le groupe, plus de colonne vide (02/11/2026)
Retour de Joseph (PC portable vs grand écran) : un grand espace vide autour de « Rétablir l'Accueil » quand « Mes fonctions » passe à la ligne. Cause : le lien était une colonne séparée à droite du groupe. Maintenant dans le pied du groupe (`Groupe` : props `extension`, `pied`), et « Mes fonctions » occupe la largeur restante (`flex: 1 1 auto`). Vérifié : `vite build` seulement ; NON testé visuellement à la largeur d'un portable.

### Ruban : une seule rangée, défilement horizontal (02/11/2026)
Demande de Joseph : sur écran étroit, ne pas faire descendre « Mes fonctions » (double perte d'espace d'édition), mais défiler horizontalement pour atteindre les fonctions cachées, dans tous les onglets. Rangées des groupes : `flexWrap: nowrap` + `overflowX: auto` (`.ruban-defile`, barre fine), groupes `flexShrink: 0`, boutons d'un groupe sur une ligne. La barre de mise en forme (Style, Police, G, I…), fournie par l'éditeur, passe toujours à la ligne : volontairement (ses palettes s'ouvrent en dessous et seraient rognées par un conteneur défilant). Vérifié : maquette du ruban seul à 700 et 1170 px (une seule rangée, défilement à 700 px, page non élargie) ; PAS dans l'éditeur complet.

### Barre de mise en forme : une seule rangée défilante sur le bureau (02/11/2026)
Demande de Joseph (même principe que le ruban : uniformité, moins de risques d'erreur, plus de place pour le texte). `BarreOutils` (`Editeur.jsx`) : `flexWrap: nowrap` + `overflowX: auto` (classe `.barre-defile`, enfants `flex-shrink: 0`) sur le BUREAU ; le mobile garde le retour à la ligne. Les deux palettes (couleur du texte, surlignage) étaient `position: absolute` sous leur bouton — elles auraient été rognées par le conteneur défilant : elles sont maintenant `position: fixed`, ancrées sur le bouton (`ouvrirPalette`, `posPalette`, abscisse bornée à `innerWidth - 190`), fermées dès qu'on fait défiler la barre. Vérifié : éditeur réel (Supabase simulé) à 800 et 1400 px : barre sur une seule rangée de 41 px, palette visible et non rognée, aucune erreur JS ; NON testé : autres fenêtres flottantes ouvertes depuis la barre, usage tactile.

### Ruban : « Lire à voix haute » sur une seule ligne (02/11/2026)
Message de Joseph tronqué (« lire à haute voix doit rester autant que possible sur la m… », suite non reçue) interprété comme « sur la même ligne » : le contrôle (bouton + voix + vitesse + solde de caractères) était sur 3 lignes (`maxWidth: 230`, `flexWrap: wrap`) et gonflait le ruban. Maintenant `nowrap` (le ruban défile horizontalement si l'écran est étroit). INTERPRÉTATION À CONFIRMER. Vérifié : `vite build` seulement.

### Menu « ⋯ » mobile : Lire à voix haute sur une seule ligne (02/11/2026)
Même demande que pour le ruban : le contrôle (bouton + voix + vitesse + solde) est dans un conteneur `nowrap` pleine largeur du menu « ⋯ » (`Editeur.jsx`), défilant horizontalement si 360 px ne suffisent pas. Vérifié dans l'éditeur réel (Supabase simulé) à 360 px : bouton, voix et vitesse sur une ligne, `scrollWidth == innerWidth`, aucune erreur JS ; le solde de caractères n'apparaissait pas dans ce test (pas de compte) : à vérifier en usage réel.

### Rechercher / remplacer : caractères spéciaux « à la Word » (02/11/2026)
Demande de Joseph (captures de la fenêtre Word : « tu n'as pas encodé toutes les fonctions ») ; ordre convenu : caractères spéciaux, puis « Atteindre », début/fin de mot, recherche par mise en forme (+ remplacement avec mise en forme), puis le reste.
- `rechercheTexte.js` : jetons `^s ^t ^l(^n) ^w ^? ^# ^$ ^f ^g ^^` compilés en expression régulière SUR LE TEXTE PLIÉ (parties littérales pliées comme avant ; sans jeton : chemin `indexOf` inchangé) ; `developperRemplacement` (`^s ^t ^l ^^ ^&`) ; texte « à plat » : tabulation → `\t`, saut de ligne → `\n`, note → `NOTE` (U+E001), image/autre → `OBJET` (U+FFFC), dans l'éditeur ET pour le livre (`texteDuBloc`). `^p` / `^m` : NON pris en charge (la recherche ne traverse jamais deux paragraphes) → annoncés (`jetonsNonPris`), jamais ignorés en silence.
- `rechercheEditeur.js` : un remplacement contenant `\t` / `\n` insère de VRAIS éléments (nœuds `tabulation`, `hardBreak`) via `replaceWith` (marques du point d'insertion conservées) ; sinon `insertText` comme avant.
- Fenêtre : « Plus >> » → « Spécial ▾ » (liste en flux, pas en popover : le panneau défile et rognerait un menu flottant), s'insère dans le dernier champ actif.
- Vérifié : moteur (node : `^s ^w ^t ^l ^# ^$ ^? ^^`, accents, mot entier, remplacement), éditeur réel (Supabase simulé) : `^s`→`^t` (2 nœuds tabulation), `^l`→`^l^l` (1 → 2 sauts), `^w`→espace, `1^s000`, menu Spécial. NON testé : « Tout le livre » avec ces jetons, très gros livre, mobile.

### « Atteindre » (Ctrl+G) (02/11/2026) — 2e chantier de la recherche « à la Word »
`RechercheRemplacement.jsx` : 3e onglet « Atteindre » (`portee === "atteindre"`, prop `porteeInitiale`), ruban Accueil › Édition (`atteindre` dans `rubanCatalogue.js` / `actionsRuban`), Ctrl+G (`Editeur.jsx`). Destinations : chapitre/partie (liste → `onOuvrirNoeud`), intertitre (nœuds `heading`), ligne (`atteindreLigne` dans `Editeur.jsx`, d'après `numérosDeLigne` de la marge et `posAtCoords`), paragraphe (tout bloc de texte : les titres comptent), page ESTIMÉE (1 800 car./page sur tout le livre ; autre chapitre : `enAttente` appliqué quand le chapitre est ouvert), note, image. `rechercheEditeur.js` : `ciblesDe`, `atteindreCible` (n° exact ou relatif « +3 » / « −2 » depuis le curseur), `placerAuCaractere`. Vérifié dans l'éditeur réel (Supabase simulé) : paragraphe 3, Suivant, ligne 1 / 999 (message d'erreur), intertitre 2, note absente (message), page 1 ; NON testé : « chapitre ou partie » avec un vrai livre, page dans un AUTRE chapitre (mécanisme `enAttente`), image, mobile.

### Rechercher / remplacer : début de mot, fin de mot (02/11/2026) — 3e chantier de la recherche « à la Word »
Options `debutMot` / `finMot` (`rechercheTexte.js`, `trouver`) : la limite n'est contrôlée que d'un côté ; `motEntier` = les deux. Boutons « Début de mot » / « Fin de mot » dans le panneau « Plus >> » de `RechercheRemplacement.jsx` (état dans `options`, donc chapitre ET livre). Vérifié (node) : « temp » libre = 5 occurrences, début de mot = temps / température / Temps (pas « longtemps », « contretemps »), fin de mot « temps » = temps / longtemps / contretemps / Temps ; `vite build`. NON testé dans le navigateur (même chemin de code que « Mot entier »). Reste de la liste : recherche et remplacement par mise en forme, puis le reste (ignorer ponctuation et espaces).

### Rechercher / remplacer : recherche par mise en forme seule (03/11/2026) — 4e chantier de la recherche « à la Word »
`rechercheEditeur.js` : `FILTRES_FORMAT` (gras, italique, souligné, barré, surligné, couleur / police / taille de `textStyle`, indice, exposant), `filtresActifs`, `occurrencesDansDoc` filtre selon `options.format` (requête vide + filtres = suites continues de caractères conformes ; avec requête = occurrences entièrement conformes ; notes ignorées en présence de filtres). Panneau « Plus >> » de `RechercheRemplacement.jsx` : boutons à bascule + « Effacer » ; `formatSeule` désactive Remplacer / Tout remplacer. « Tout le livre » ignore les filtres (dit dans le panneau). Vérifié : moteur sur un schéma ProseMirror (node : gras, gras+italique, couleur, avec texte, tabulation qui interrompt) ; `vite build`. NON testé dans le navigateur (panneau), ni dans l'éditeur réel. Reste : remplacement avec mise en forme, recherche par mise en forme dans « Tout le livre », ignorer ponctuation et espaces.

### Remplacer avec mise en forme (03/11/2026) — 5e chantier de la recherche « à la Word »
`rechercheEditeur.js` : `FORMATS_REMPLACEMENT`, `formatsRempActifs`, `appliquerFormat` (addMark / removeMark ; couleur / police / taille retirées en vidant l'attribut de `textStyle`) ; `appliquer(tr, o, remplacement, e, fmt)` : requête vide = mise en forme seule sur l'occurrence, sinon texte remplacé puis plage `from → from + longueur` mise en forme ; `remplacerUne` / `remplacerToutes` reçoivent `fmt`. UI : boutons à trois états dans « Plus >> » (`formatRemp`), `peutRemplacer` (requête OU au moins une mise en forme). Vérifié : node sur un schéma ProseMirror (texte + gras, gras→italique, retrait couleur / taille, surlignage + exposant exclusif) ; `vite build`. NON testé dans le navigateur ni l'éditeur réel. Reste : recherche par mise en forme dans « Tout le livre », ignorer ponctuation et espaces.

### Recherche par mise en forme dans « Tout le livre » (03/11/2026)
`rechercheTexte.js` : `FORMES_HTML` (balises STRONG/B, EM/I, U, S/DEL, MARK, SUB, SUP ; style en ligne couleur / police / taille), `filtresHtmlActifs`, `texteEtFormes` (texte à plat + ensemble de mises en forme par caractère ; éléments spéciaux = sans forme), `occurrencesFormatees` ; `chercherDansHtml` prend ce chemin si `options.format` a des filtres (notes et titres ignorés). Panneau : bouton « Chercher dans le livre » actif avec filtres seuls, titres non cherchés, « Tout remplacer dans le livre » masqué si filtre actif. Vérifié : Chromium + bundle esbuild sur un HTML de test (gras, gras+italique, couleur, avec texte, tabulation qui interrompt) ; `vite build`. NON testé dans le panneau avec un vrai livre. Reste : ignorer ponctuation et espaces.

### Ignorer ponctuation et espaces (03/11/2026) — 6e et dernier chantier de la recherche « à la Word » prévu
`rechercheTexte.js` : options `ignorerPonct` (`\p{P}\p{S}`, hors NOTE / OBJET) et `ignorerEsp` (`\s`, nbsp, espace fine) ; `trouver` délègue à `trouverEnIgnorant` (texte et requête réduits aux caractères retenus + table d'indices vers l'original, limites de mot contrôlées sur l'original, occurrence bornée par des caractères retenus) sauf si la requête contient des jetons `^`. Boutons dans « Plus >> » de `RechercheRemplacement.jsx`. Vérifié (node) : « cest » → « c'est », « peutêtre » → « peut être » / « peut-être », « 1000 » → « 1 000 », mot entier, remplacement ; `vite build`. NON testé dans le navigateur ni l'éditeur réel. Restent non faits : `^p` / `^m` (recherche à travers deux paragraphes), recherche par style de paragraphe (Titre 1…), formats appliquant une couleur précise.

### Statistiques (03/11/2026) — ruban, fonction 3 sur 29 (Révision › Vérification)
`src/lib/statistiquesTexte.js` (PUR) : `statistiquesDeBlocs` (mots, caractères, paragraphes non vides, phrases, notes via le caractère NOTE, pages à 1 800 car., temps de lecture 230 / 150 mots/min, mots fréquents ≥ 3 occurrences hors mots vides), `blocsDeDocument(doc, from, to)` (ProseMirror, rognage à la sélection), `formaterDuree`. `StatistiquesTexte.jsx` (fenêtre, 3 portées ; le livre lit `blocsDeHtml` des autres chapitres et le document vivant du chapitre ouvert), `actionsRuban.statistiques` dans `Editeur.jsx`, statut « fait » dans `rubanCatalogue.js`. Vérifié : calcul (node : notes, paragraphes vides ignorés, phrases, fréquences, durées), `vite build`. NON testé dans le navigateur (fenêtre, sélection, livre entier), ni sur mobile (pas d'entrée dans le menu ⋯). Suite du ruban, par ordre : Volet de navigation, Zoom, Commentaires, Comparer deux versions, Citation de la Bibliothèque + Bibliographie, Nouveautés, Envoyer un retour, Suivi des modifications.

### Rechercher : liste des résultats avec ligne (03/11/2026, retour de Joseph : « si je ne vois pas la ligne comme Word, je dois tout passer en revue »)
`RechercheRemplacement.jsx` (portée « Ce chapitre ») : liste défilante de toutes les occurrences (≤ 300), « i / total — ligne N » + extrait (40 car. avant / après, texte lu dans le document ProseMirror, notes = « Note : … »), clic = `allerA(editor, i)`, courante en violet et gardée visible. `ligneDePos(pos)` (`Editeur.jsx`) : `coordsAtPos` comparé aux `numérosDeLigne` de la marge (même calcul que `atteindreLigne`). Vérifié : `vite build` SEULEMENT ; NON testé dans le navigateur (rendu de la liste, exactitude des numéros de ligne, performance avec 300 résultats, mobile). Pas fait : même liste pour « Atteindre ».

### Clic sur un résultat de recherche + numéros de ligne pour le Co-pilote (03/11/2026, retour de Joseph : « quand je clique sur la ligne je dois être redirigé vers l'éditeur » ; « le Co-pilote ne sait pas lire les lignes »)
- `montrerPosition(editor, pos)` (`rechercheEditeur.js`, appelée par `allerA`) : cause = `scrollIntoView` de ProseMirror part de la sélection DOM ; focus dans le panneau de recherche → il ne trouve pas le conteneur défilant et rien ne bouge. On remonte nous-mêmes jusqu'au parent `overflow-y: auto|scroll` et on cale le passage au tiers de la hauteur.
- Co-pilote : `texteNuméroté()` (`Editeur.jsx`) construit « [L12] … » en rattachant chaque mot à sa ligne de marge (`coordsAtPos` comparé à `numérosDeLigne`, fonctionne hors écran contrairement à `posAtCoords`) ; fourni par un ref (`lecteurLignesRef` dans `App.jsx` : `enregistrerLecteurLignes` → prop `lecteurLignes` de `CopiloteIA`), appelé à CHAQUE envoi du fil de dialogue et substitué à `texteActuel` (pas de jetons en plus, hors repères). Règle « NUMÉROS DE LIGNE » dans `promptDialogue` (citer ligne + extrait exact, ne pas recopier les repères dans une réécriture). Éditeur masqué (`offsetParent === null`, mobile) → null → texte simple. Pas branché : bouton « Analyser » et autres onglets.
- Vérifié : `vite build` SEULEMENT. NON testé : défilement réel au clic (conteneur défilant détecté par `getComputedStyle`), exactitude des repères sur un vrai chapitre (mots à cheval sur deux lignes → rattachés à la ligne où ils COMMENCENT), obéissance réelle de l'IA.

### Co-pilote : résultats payants conservés, annulations ciblées (03/11/2026, retour de Joseph : « en quittant la page l'en-cours de réflexion disparaît et les propositions qui ont eu un coût aussi… gabegie de requêtes »)
Causes relevées dans `CopiloteIA.jsx` : (1) un SEUL `abortRef` : lancer une analyse annulait toute autre analyse en cours (requêtes payées jetées) ; (2) les résultats de recomposition, « Aide-moi à avancer » (diagnostic + historique), page blanche et définition du projet n'étaient qu'en état React → perdus au démontage ; (3) un appel en cours n'était pas retrouvé au remontage, et à la fin d'un appel lancé sur le chapitre A alors qu'on était sur B, le résultat s'affichait chez B et `données` n'était jamais remis à zéro au changement de chapitre.
Corrigé : `src/lib/copiloteConserve.js` (registre des appels en cours en mémoire + événements `cursus-copilote-etat`, mémoire des analyses de la session, stockage `localStorage` `cursus-copilote-resultat-v1:<id>:<clé>`) ; `signalPour(clé)` = un contrôleur d'annulation par demande ; `nœudIdRef` + gardes (`nœudIdRef.current === nœudId`) avant tout `setState` après un `await` ; au changement de chapitre `données` est réinitialisé puis rempli (mémoire, base) ; les 4 résultats « locaux » sont restaurés par `useEffect([nœudId, projetId])`. Les 5 onglets restent en base (`analyses_copilote`), les fils en base (`dialogues_copilote`).
Vérifié : registre et mémoire (node), `vite build`. NON testé dans le navigateur (navigation pendant une analyse, retour sur le chapitre) ni avec l'IA réelle. **Pas traité** : les fenêtres de l'éditeur (Correction rapide, Vérifier les faits, Vérifier le fond, Profil de lisibilité, Question rapide, Lire une photo) perdent leur résultat quand on les ferme ; un appel interrompu par la fermeture de l'onglet du navigateur est perdu ; le mode « analyse automatique » refait une demande à chaque frappe si activé (à vérifier : `analyser` change avec `texteActif`).

### Fenêtres de l'éditeur : résultats et demandes conservés (03/11/2026, suite de « gabegie de requêtes »)
Correction rapide (`correction`), Vérifier les faits (`faits`), Vérifier le fond (`avis`), Profil de lisibilité (`profil`), Lire une photo (`photo`), Question rapide (`question`) : même mécanisme que le Co-pilote (`src/lib/copiloteConserve.js`, hook `src/lib/useReprise.js`). Props `noeudId` passées par `Editeur.jsx` (Question rapide hors éditeur : « global »). Chaque lancement : `nouveauSignal(noeudId, CLE)` (annule la demande précédente de même sorte, jamais celle d'un autre outil), `marquerDebut`, `sauverResultat` AVANT `marquerFin(…, issue, signal)` ; `marquerFin` ignore une fin périmée (relance entre-temps). Fermer (✕ / Fermer) N'ANNULE PLUS (avant : ✕ appelait `abort()` dans Avis / Profil / Lire une photo, et Question rapide abandonnait au démontage) ; seul « Annuler » appelle `annulerEnCours`. Le résultat est effacé par une décision de l'auteur·ice (Tout refuser, Oublier, Relancer, Effacer, application / insertion). Lire une photo ne stocke jamais la photo (lourde) : après reprise l'emplacement dit « photo non conservée » et « relire » est désactivé. Stockage = `localStorage`, propre à l'appareil.
Vérifié : registre (node : annulation, fin périmée, fin valide), `vite build`. NON testé dans le navigateur (fermer puis rouvrir pendant une demande, reprise après changement de chapitre), ni avec l'IA réelle. Non couvert : Nettoyage mécanique (pas d'IA), fermeture de l'onglet du navigateur, audits CursAudit (côté serveur, déjà en base).

### Co-pilote : copie locale des 5 onglets + erreur d'enregistrement journalisée (03/11/2026, retour de Joseph : « tout a été effacé en faisant Ctrl+F5 »)
Hypothèse principale (NON confirmée) : les résultats produits AVANT le déploiement des correctifs du jour n'étaient conservés nulle part pour « Aide-moi à avancer », recomposition, page blanche (état React seul) ; pour les 5 onglets, la base (`analyses_copilote`) aurait dû les garder — si ceux-ci aussi ont disparu, l'enregistrement en base échoue (table / règles RLS / contrainte unique `noeud_id,onglet` ?). Ajouté : copie locale `onglet-<nom>` de chaque onglet (`màjDonnées`), relue au chargement si la base n'a rien (et nouvelle tentative d'enregistrement en base), échec d'enregistrement journalisé (`journal_erreurs`, contexte `CopiloteIA:enregistrerAnalyse`) → à lire dans « Journal des erreurs » après une analyse. Vérifié : `vite build` seulement.

### INCIDENT : une heure de travail perdue après Ctrl+F5 (03/11/2026) — enregistrement du texte rendu fiable
Joseph : le texte travaillé pendant une heure est revenu « comme avant » après Ctrl+F5 ; l'historique ne montrait qu'UN instantané (23:46, 1417 mots). **Cause NON confirmée** (pas d'accès à sa base ni à son navigateur). Défauts RÉELS trouvés dans le code (antérieurs au 03/11, pas introduits par les changements du jour) : (1) `sauvegarderNœud` (App.jsx) n'attendait ni ne renvoyait le résultat de `nœudsAPI.sauvegarderTexte`, et `Editeur.jsx` affichait « Sauvegardé » juste après l'appel, sans contrôle ; (2) Supabase renvoie SANS erreur une mise à jour qui ne touche aucune ligne (droits / session) ; (3) une écriture FORCÉE toutes les 30 s réécrivait `contenuRef.current` même inchangé : un onglet / un appareil resté ouvert sur l'ANCIEN texte (le téléphone ?) pouvait écraser en base le travail fait ailleurs — hypothèse la plus cohérente avec « tout est redevenu comme avant », à confirmer ; (4) « Restaurer » une version ne déclenchait pas d'enregistrement.
Corrigé : `api.js` `sauvegarderTexte` (`.select("id")`, erreur si 0 ligne) ; `enregistrerRef` (`Editeur.jsx`) : 3 réessais espacés, `dernierEnregistréHtml` = texte confirmé par la base, indicateur rouge « NON ENREGISTRÉ — ne rechargez pas » (`echec`), erreur journalisée (`Editeur:sauvegardeTexte`), pas d'instantané si le texte n'a pas pu être écrit ; écriture forcée de 30 s SEULEMENT si le texte a changé ; copie locale `cursus-brouillon-v1:<nœudId>` (`src/lib/brouillonLocal.js`, écrite 0,8 s après la dernière frappe, supprimée seulement quand la base confirme le même texte) et bandeau de récupération au chargement si elle diffère du texte du compte ; `beforeunload` (le navigateur demande confirmation tant que rien n'est confirmé) + dernier essai sur `visibilitychange: hidden` ; « Restaurer » une version enregistre le texte restauré.
Vérifié : `vite build` SEULEMENT. NON testé : navigateur (bandeau de récupération, indicateur rouge, confirmation au rechargement), refus réel de la base. **Pas fait (à proposer)** : détection de conflit entre deux appareils (comparer `mis_a_jour` à l'écriture et refuser d'écraser un texte plus récent : le défaut (3) corrigé ci-dessus laisse subsister le cas d'un onglet ancien MODIFIÉ puis enregistré), synchronisation temps réel, sauvegarde de la copie locale pour les autres chapitres.

### Détection de conflit entre appareils / onglets (03/11/2026, suite de l'incident « heure de travail perdue »)
`nœudsAPI.sauvegarderTexteControle(nœudId, texte, versionConnue, texteConnu)` (`api.js`) : verrou optimiste sur `noeuds.mis_a_jour` (`UPDATE … WHERE mis_a_jour = version connue`). 0 ligne → relecture : même texte que le nôtre = ok ; texte du compte = celui qu'on connaît (seule la version a changé) = nouvel essai puis écriture directe (garde-fou contre un faux conflit dû au format de date) ; sinon `conflit: { texte, mis_a_jour }` et RIEN n'est écrit. `App.sauvegarderNœud(id, html, controle)` relaie et met `mis_a_jour` à jour dans l'état. `Editeur.jsx` : `versionConnue` (initialisée par `nœud.mis_a_jour`, renouvelée après chaque écriture), `enConflit` (bloque toute écriture tant que l'auteur·ice n'a pas choisi), bandeau « modifié ailleurs » avec **Garder MA version** (celle du compte va dans l'historique) / **Prendre la version du compte** (la mienne va dans l'historique) — l'une et l'autre restent dans `versions_noeuds` ; contrôle au retour sur l'écran (`focus` / `visibilitychange`, ≤ 1 fois / 5 s) : rien de non enregistré ici → la version du compte est chargée avec un avis (l'ancienne dans l'historique) ; du texte non enregistré ici ET un autre texte au compte → conflit. Indicateur `conflit` rouge. Conflits journalisés (`Editeur:conflit`).
Vérifié : logique de `sauvegarderTexteControle` sur une base factice (node : écriture normale, texte modifié ailleurs → conflit sans écriture, version changée seule → écrit, texte déjà identique, version nulle) ; `vite build`. NON testé : deux vrais onglets / appareils, format réel de `mis_a_jour` (si la colonne est absente de `noeuds`, `nœud.mis_a_jour` est `undefined` et l'ancien chemin sans contrôle est utilisé), bandeaux dans le navigateur. Pas couvert : conflit sur un autre chapitre que celui ouvert (le Rechercher/remplacer dans le livre écrit sans contrôle), fusion automatique des deux versions.

### Passage surligné : Co-pilote plus attentif + « Conseils de recomposition (partie surlignée) » (03/11/2026, retour de Joseph)
Deux demandes jumelles. (1) « Aide-moi à avancer » n'envoyait que le chapitre entier : le passage marqué (surlignage gris « à analyser ») n'était mentionné nulle part (seul le fil de dialogue le recevait depuis le 01/11) → `demanderJeSuisBloqué` joint maintenant un bloc « PASSAGE MARQUÉ PAR L'AUTEUR·ICE » (sauf si la source choisie est déjà « surligné pour analyse » : texte déjà limité aux fragments) ; la règle du fil (`promptDialogue`) dit qu'un passage marqué est le POINT D'ATTENTION par défaut (« ici », « ce passage » = le marqué), pas seulement quand l'auteur·ice emploie « la partie marquée ». Le Guide directif passe par le fil : couvert. Pas couvert : le bouton « Analyser » (il suit le sélecteur Chapitre / Sélection / Surligné), les autres entrées. (2) `lancerConseilsRecomposition(portée)` : « chapitre » ou « surligne » (fragments marqués seuls, séparés par [...], consigne « limite-toi à ces fragments » dans le message) ; deux boutons côte à côte, le second grisé sans passage marqué ; titre « Conseils de recomposition — chapitre entier / partie surlignée » au-dessus des résultats ; portée mémorisée (`recomposition-portee`) avec le résultat. Même emplacement de résultat pour les deux (un nouveau résultat remplace l'ancien : choix de l'auteur·ice en relançant). Vérifié : `vite build` SEULEMENT ; NON testé : navigateur, obéissance réelle de l'IA.

### Co-pilote : numéros de ligne dans TOUTES les analyses (03/11/2026, retour de Joseph : « quand Copilote se réfère au texte il doit mentionner les numéros de lignes, plus commode pour remplacer qq chose »)
Constat : le 03/11 les repères `[L12]` n'avaient été branchés que sur le FIL de dialogue ; les onglets d'analyse, les conseils de recomposition et « Aide-moi à avancer » recevaient le texte brut, donc ne pouvaient pas citer de lignes. Ajouté (`CopiloteIA.jsx`) : `NOTE_LIGNES` (consigne glissée dans le message utilisateur : citer « (ligne 26) » / « (lignes 26-28) » + court extrait exact, y compris dans les champs JSON ; ne pas recopier les repères dans une réécriture) et `lireTexteNuméroté()` (`lecteurLignes.current()`). Utilisé par `analyser` (suggestions, personnages, références, cohérence) quand la source = chapitre entier — PAS pour « vérification » (le serveur compare des citations au texte brut) —, `lancerConseilsRecomposition("chapitre")` (les tranches sont découpées dans le texte numéroté) et `demanderJeSuisBloqué`. Pas de repères quand la source est « sélection » ou « surligné » (ce sont des extraits sans correspondance de lignes fiable), ni quand l'éditeur est masqué (mobile). Les lignes sont des lignes d'écran : elles bougent si on modifie le texte ou redimensionne la fenêtre (le dire à l'auteur·ice avant de remplacer plusieurs passages d'affilée : relancer ou revérifier). Vérifié : `vite build` SEULEMENT ; NON testé : navigateur, respect réel de la consigne par l'IA (surtout dans les champs JSON), exactitude des numéros sur un vrai chapitre.

### Co-pilote : citer le chapitre quand le passage vient d'un autre chapitre (03/11/2026, précision de Joseph : « préciser le chapitre lorsque la référence est hors du chapitre ; « ligne » ou « L » importe peu »)
`NOTE_LIGNES(titre)` (désormais une fonction) précise que les repères `[Ln]` valent pour le chapitre OUVERT (titre cité) et demande, pour un passage venant d'un AUTRE chapitre (chapitre précédent joint…), d'indiquer le TITRE du chapitre — jamais un numéro de ligne inventé (ces textes n'ont pas de repères). Même règle dans le contexte du fil et dans la section « NUMÉROS DE LIGNE » de `promptDialogue` ; `titreNœud` ajouté aux dépendances des callbacks concernés. Le format « L104 » ou « ligne 104 » est indifférent (Joseph). Limite : le Co-pilote ne reçoit le contenu d'un autre chapitre que si l'auteur·ice joint le précédent ; il ne peut donc citer que celui-là. Vérifié : `vite build` seulement.

### Inscription d'Annie L. (05/11/2026) : lien de confirmation e-mail qui « ne s'ouvre pas » + code cadeau
Cas réel : une amie de Joseph (code cadeau CursEdit / CursAudit) crée son compte ; l'e-mail de confirmation (expéditeur bonjour@cursus.pro, gabarit Supabase par défaut EN ANGLAIS « Confirm your email address / Confirm email address ») a un lien qui ne s'ouvre pas. **Cause NON confirmée** (pas d'accès au tableau de bord Supabase) ; hypothèses classées : (1) `signUp` n'envoyait PAS `emailRedirectTo` : le lien renvoie alors vers l'« URL du site » (Site URL) de Supabase → Authentication → URL Configuration, qui peut ne pas être https://cursus.pro (ancienne adresse Vercel, localhost…) ; (2) lien à usage unique déjà consommé ou expiré (aperçu de messagerie / antivirus qui « clique » le lien, ouverture dans la fenêtre intégrée de Mail) → #error_code=otp_expired. Corrigé côté code (`src/lib/auth.jsx`) : `emailRedirectTo: window.location.origin` à l'inscription, bouton « Renvoyer l'e-mail de confirmation » (`supabase.auth.resend`), message clair sur le retour d'un lien en erreur (lecture du `#error_code` de l'URL), consigne d'ouverture du lien. **À faire dans Supabase par Joseph** : URL Configuration (Site URL = https://cursus.pro ; Redirect URLs : https://cursus.pro/** et https://www.cursus.pro/**), gabarit « Confirm signup » à traduire / vérifier (`{{ .ConfirmationURL }}`). Code cadeau : `creer-session-checkout` n'a pas d'option `payment_method_collection` → pour un abonnement à 100 % Stripe Checkout redemande une carte (et STRIPE EST EN MODE TEST : une vraie carte est refusée) ; ajouté `payment_method_collection: "if_required"` pour les codes à 100 % en abonnement (**fonction à REDÉPLOYER**). Un code peut aussi être limité à un e-mail (`client_email`), un palier (`palier_cible`), un produit (`produit_cible`), une période, un nombre d'utilisations : le message d'erreur du paiement le dit. Vérifié : `vite build` seulement.

### Code cadeau d'Annie L. : vérifié dans l'écran Administration (05/11/2026)
Capture de Joseph : code `ANNIELALÉ-100%-SMDD`, e-mail cible `annielale@icloud.com` (= l'adresse de son inscription), 100 %, 3 mois, tous paliers, les deux produits, jusqu'au 31/12/2026, 0 utilisation, actif → le code est CORRECT. Piège repéré : le code contient un É et un % ; retapé sans accent ou collé avec un É décomposé (iPhone / Mac) il aurait été « introuvable ». `creer-session-checkout` (**à REDÉPLOYER**) compare maintenant sans accents ni espaces, en majuscules (tous les codes sont lus puis comparés : la table est petite). Reste inconnu : l'état de son compte Auth (confirmé ou non, tentatives de connexion) — à lire dans Supabase › Authentication › Users et Logs. Vérifié : aucun test (déploiement et base hors de portée).

### Porte d'entrée de CursEdit : abonnement ou code obligatoire (06/11/2026)
Constat de Joseph en testant un compte vierge (`+test1`) : il entrait dans CursEdit sans abonnement ni code. Décision : on n'entre qu'en passant par la tarification, avec un abonnement actif OU un code promotionnel (ex. 100 % pendant 3 mois à l'Initié, défini dans Administration). Avant : `abonnementsAPI.statutAccès` ne bloquait qu'à l'ouverture d'un chapitre, avec un message faux (« période de 3 mois passée ») pour un compte jamais abonné.
- `PorteAbonnement.jsx` (enveloppe `AppConnectée` dans `App.jsx`, espace CursEdit seulement) : motifs bloqués `jamais_abonné` et `annulé_ancien` → page « Active ton accès à CursEdit » avec `GrillePaliers` (case code promotionnel), « Changer d'espace », « Se déconnecter ». Jamais bloqué : `joseph.pioggia@gmail.com`, abonnement actif, `annulé_recent` (lecture seule 3 mois, CGV art. 6), et toute erreur de lecture du statut (fail-open). L'accès est revérifié toutes les 5 s (le webhook Stripe peut tarder après un paiement) + bouton « vérifie maintenant ».
- CursAudit n'est PAS concerné (paiement à l'acte). Le blocage est côté écran ; la base n'empêche pas encore la lecture (RLS inchangées).
- Vérifié (navigateur, Supabase simulé) : sans abonnement → blocage ; actif → application ; erreur 500 → application ; `vite build`. NON testé : compte réel, retour de paiement Stripe, compte admin.

### Paiement : adresse verrouillée sur le compte connecté (06/11/2026)
Découvert en testant le compte `+test1` : la page Stripe affichait `joseph.pioggia@gmail.com` (adresse préremplie par Stripe Link) et le webhook rattache l'abonnement à `session.customer_details.email`, pas au compte connecté → l'abonnement aurait été activé sur un AUTRE compte (ici le compte propriétaire), ou nulle part (« Utilisateur introuvable ») si l'adresse n'existe pas dans Supabase. Risque réel pour tout client (ex. Annie) qui paie avec une autre adresse que celle de son compte.
- `creer-session-checkout` (**à REDÉPLOYER**) : `customer_email` = adresse du compte connecté (champ non modifiable sur la page Stripe) + `client_reference_id` = identifiant du compte. Sans jeton valide : comportement d'avant.
- `stripe-webhook` (**à REDÉPLOYER**) : branche CursEdit retrouve l'utilisateur par `client_reference_id` d'abord, puis par e-mail (anciennes sessions). Le chemin CursAudit (code promo) cherche toujours par e-mail : sans effet puisque l'adresse est maintenant verrouillée.
- Vérifié : syntaxe des deux fichiers (esbuild). NON testé : appel Stripe réel (ni le comportement de Link avec `customer_email`), redéploiement non fait.

### Écran de connexion : messages exacts, lien « Renvoyer l'e-mail » seulement quand il sert (06/11/2026)
Retour de Joseph : après deux essais l'e-mail de confirmation n'était plus nécessaire, mais l'écran continuait de l'y inviter (« il n'y a aucun moyen de contrôler »). Causes (`src/lib/auth.jsx`) : (1) inscrire une adresse DÉJÀ confirmée ne renvoie AUCUNE erreur chez Supabase (anti-énumération) mais un utilisateur à `identities` vide et n'envoie aucun e-mail — l'écran affichait quand même « Compte créé ! Vérifiez votre e-mail » ; (2) le lien « Renvoyer l'e-mail de confirmation » était affiché en permanence et répondait « E-mail renvoyé » quoi qu'il arrive.
- Inscription : `identities` vide → bascule sur « Connexion » avec « Cette adresse a déjà un compte. Aucun e-mail n'a été envoyé : connectez-vous ». « Compte créé… » seulement pour une vraie création.
- `peutRenvoyer` : le lien n'apparaît qu'après une création de compte, une connexion refusée « Email not confirmed », ou un lien de confirmation en erreur. Son message de retour est conditionnel (« si cette adresse attend sa confirmation… ; si rien n'arrive, l'adresse est déjà confirmée »).
- `traduireErreurAuth` : « Email not confirmed », « Invalid login credentials », limite « after N seconds », limite d'envoi d'e-mails, « User already registered », mot de passe trop court → français avec la conduite à tenir.
- Vérifié (navigateur, Supabase simulé) : lien absent au départ ; adresse existante → « déjà un compte » sans « Compte créé » ; nouvelle adresse → « Compte créé » + lien ; connexion non confirmée → message français + lien ; `vite build`. NON testé : vrai Supabase (forme exacte de la réponse pour une adresse existante, `identities` vide d'après la documentation), adresse existante MAIS non confirmée (Supabase renvoie un utilisateur normal et renvoie l'e-mail : « Compte créé » reste alors exact).

### CursAudit : « Passer outre » le blocage mise en page, compte propriétaire seulement (07/11/2026)
Demande de Joseph (son manuscrit « Enfentements_manuscrit.docx », 9 404 mots, 0 titre de chapitre détecté) : pouvoir créer l'audit malgré l'encadré rouge « Mise en page à résoudre avant de créer cet audit » (`diagnostiquerQualitéImport` : `segmentationIrrégulière` ou `titresQuasiInexistants` → `problèmeMiseEnPage`, qui désactivait « Créer »). `CursAudit.jsx` : case « Passer outre (compte propriétaire) » dans les deux encadrés rouges, visible UNIQUEMENT pour `joseph.pioggia@gmail.com` (`useAuth`) ; cochée, `blocageMiseEnPage` devient faux et le bouton de création se débloque. Les clients voient toujours le blocage (résoudre dans leur traitement de texte ou commander la mise en page). Conséquences écrites dans la case : sans titres de chapitre, le pré-audit par chapitre est moins précis ; une segmentation irrégulière gonfle le nombre d'unités donc le prix. Piège rencontré : un remplacement global de `!!problèmeMiseEnPage` avait aussi réécrit la déclaration de la nouvelle variable (erreur « Cannot access before initialization », trouvée par le test navigateur). Vérifié (navigateur, Supabase simulé) : propriétaire → case présente, bouton débloqué une fois cochée ; client → encadré rouge, pas de case ; `vite build`. NON testé : création réelle d'un audit sans chapitres (le pipeline serveur n'a pas été exécuté), qualité du pré-audit sur un texte sans structure.

### Politique de confidentialité : IA, photos, audio, voix (07/11/2026)
Déclencheur : un texte généré par une IA de recherche (collé par Joseph) affirmait que Cursus « n'utilise pas les textes pour entraîner l'IA », que l'accès est « strictement cloisonné » et que l'historique « prouve l'antériorité », avec des citations vers `cursus-pro.com` (domaine absent du dépôt : à confirmer par Joseph). Vérification contre le dépôt : la politique ne disait RIEN sur l'entraînement et ne mentionnait ni les photos (Lire une photo → Claude), ni l'audio de la dictée et la lecture à voix haute (→ OpenAI), ni la recherche web. `PagesLegales.jsx` (`PolitiqueConfidentialite`, mise à jour 07/11/2026) : contenus soumis à un outil d'IA listés ; prestataires détaillés (Anthropic : texte, images, photos, requêtes de recherche web ; OpenAI : GPT-4o du mode « 2 IA », dictée, voix) ; nouvelle section « Vos textes et l'intelligence artificielle » (envoi seulement à la demande ou en mode automatique du Co-pilote ; **Cursus n'entraîne pas de modèle avec vos contenus** — promesse sur l'action de Cursus lui-même ; les prestataires appliquent leurs propres conditions d'API, dont une conservation temporaire limitée — AUCUNE promesse à leur place ; supervision CursAudit par case à cocher ; pas de consultation des textes hors supervision, assistance demandée et maintenance technique ; erreurs possibles de l'IA). **À valider par Joseph, puis par un avocat** (le fichier le dit déjà en tête). Reste à vérifier par Joseph dans ses comptes Anthropic et OpenAI : réglages de conservation / entraînement. Non vérifié : les règles de sécurité RÉELLES de la base (seuls les scripts SQL du dépôt ont été lus) ; le contrôle d'abonnement reste côté écran.

### Jeu d'essai de robustesse des outils IA (08/11/2026)
Suite d'une règle de « compréhension contextuelle » proposée par Joseph (écrite avec GPT, pour un assistant à mémoire) : ce qui s'en transpose à Cursus = (1) rien ne dit aujourd'hui aux outils que le texte peut venir d'une DICTÉE avec erreurs de transcription (seule la consigne du bilan et de l'avis mentionne la dictée, pour les redondances) ; (2) les noms de personnages connus ne sont pas passés aux prompts ; (3) AUCUN jeu d'essai de non-régression n'existait (déjà noté « pas fait » au registre des modèles). Construit en premier, à la demande de Joseph : `scripts/evaluer-robustesse-ia.mjs` + `scripts/essais-ia/` (`cas-robustesse.json`, `moteurs.js`, `LISEZMOI.md`). 6 cas (noms variantes en correction / bilan, homophone de dictée, ponctuation dictée, fait surprenant VOULU « le soleil se leva à l'ouest », avis sur texte à noms variants) avec vérifications mécaniques GRAVES (changer un nom ou un fait voulu, inventer un personnage, format cassé) et SOUHAITABLES (réparer un homophone, signaler une variation). Le lanceur empaquette (esbuild) les VRAIES consignes et lecteurs de réponse de `correctionRapide.js` / `avisSurLeFond.js` et applique les garde-fous de l'application (`validerParagraphe`, `sansChangementsDeStyle`). Hors ligne : valide le dispositif (la bonne réponse de référence passe, la mauvaise échoue) ; `--en-ligne` : appelle l'API Anthropic (`ANTHROPIC_API_KEY`, `--modele=`, `--repetitions=`), rapport JSON dans `scripts/essais-ia/resultats/` (ignoré par git). Code de sortie 1 si une vérification grave échoue. Vérifié : hors ligne (6 cas valides) et en ligne avec un modèle SIMULÉ (bon : 0 échec ; mauvais : échecs graves, code 1). **NON testé avec un vrai modèle** (pas de clé dans l'environnement de dev) : à lancer par Joseph, idéalement à chaque changement de modèle. Les vérifications sont volontairement larges (présence / absence de chaînes) : une réponse correcte formulée autrement peut échouer une vérification « souhaitable » ; ajuster alors le cas, pas le modèle. Suite prévue, à valider : règle courte « entrée incertaine » dans les outils qui lisent du texte libre, noms de personnages connus passés aux prompts ; ne pas coller la règle de Joseph telle quelle (elle suppose une mémoire des échanges et un dialogue, absents des appels à usage unique).

### Co-pilote : « + » pour joindre une image ou un texte à une question (08/11/2026)
Demande de Joseph (« un "+" comme dans l'échange avec l'IA pour insérer un texte ou une image pour poser la question » ; « t-rex » compris comme « texte », dictée). `src/lib/piecesJointes.js` (lecture, plafonds 3 images / 2 textes / 12 000 car., blocs de prompt) ; `FilDialogue` (`CopiloteIA.jsx`) : bouton « + », puces, collage d'image, message par défaut si la question est vide ; `envoyerQuestionDialogue(…, pièces)` ajoute le bloc texte au dernier message et les images en base64 à l'appel (réduites comme « Lire une photo »). Une pièce ne vaut que pour SON message : le fil et la base ne gardent que le nom (`pieces`), l'historique envoyé le mentionne, `promptDialogue` interdit de prétendre revoir un fichier qui n'est plus joint. Couvre la zone de saisie de tous les fils (cartes, Aide-moi à avancer, Guide directif) ; PAS les autres fenêtres (Question rapide…). Vérifié : tests unitaires du module, harnais Playwright isolé à 360 px (ajout, refus du PDF, plafonds, collage), `vite build`. NON testé : appel IA réel, app complète avec vraie base, téléphone, `mammoth` dans le build de production.

### Jeu « Lire pour traverser » : livres sur la maladie, la fin de vie et le deuil (09/11/2026)
Suite d'un article éditorial de Fnac.be collé par Joseph (13 livres sur ce thème) et de sa question « ne pourrait-on pas demander à Fnac un accès à ce genre d'info ? » : message de demande rédigé pour lui (flux produit / affiliation + autorisation de citer leurs sélections), **non envoyé à ce jour, aucune réponse**. En attendant, jeu construit SANS copier leur texte : seuls des FAITS (titre, auteur, genre) sont repris ; résumés et indices réécrits par Claude de ses propres connaissances. `public/jeux/lectures-deuil.json` (13 fiches ; 7 avec 5 indices : Oscar et la Dame rose, Nos étoiles contraires, Naissance de la clinique, Les Fossoyeurs, L'Année de la pensée magique, Changer l'eau des fleurs, Alors voilà ; les 6 autres — La Faiseuse d'étoiles, À cœur ouvert, Les Yeux ouverts, La Mort et Le Soin, La plus belle manière de vivre, Consolation — n'ont que titre / auteur / genre / résumé court, car leur contenu n'est connu que par l'article : ne JAMAIS inventer leurs détails). `categorie: null` pour Naissance de la clinique (genre discutable : jamais interrogé sur son genre). Contrôle : `node scripts/verifier-lectures.mjs`. Moteur `src/lib/jeuLectures.js` ; `LireTraverser.jsx` (menu + « Auteurs et genres » ; « Devine le livre » réutilise `DevineLeLivre`, rendu paramétrable par `titre`, `sous`, `cleStats`, `mentionFn`) ; entrée `deuil` dans `JEUX` (`leger: true`). Vérifié : vérificateur de données, parties complètes dans un navigateur à 360 px (sombre forcé, aucune erreur JS, pas de débordement), `vite build`. NON testé : téléphone réel. Le nom de Fnac n'apparaît PAS dans le jeu (pas d'autorisation). Années 2013 (Beaulieu), 2012 (Green), 2018 (Perrin), 2005 (Didion) écrites de mémoire : à recouper si un doute apparaît.

### Page d'accueil publique (09/11/2026) — REMPLACÉE le jour même (voir « Accueil : la connexion redevient l'accueil » plus bas)
Décision de Joseph : première page de Cursus accessible à tous, avec des dossiers thématiques et l'offre de lancement (un mois d'Initié en bêta, **30 places**, nouveaux auteurs dont la fiche est validée, une offre par adresse e-mail). `src/components/Accueil.jsx` (`EntreePublique`, rendue par `App.jsx` quand `!user`, à la place de `PageConnexion` directe ; `PageConnexion` reçoit `onRetourAccueil`). Règle d'orientation (`veutLaConnexion`) : connexion DIRECTE si l'appareil a déjà une connexion (`cursus_dernier_email`), si l'URL porte `?jeu=` / `?abonnement=` / `?audit=` / `?connexion` ou un `#` (liens d'authentification Supabase) ; sinon accueil ; `?accueil` force l'accueil. Contenu : héros, 3 cartes (CursEdit, CursAudit, jeux), phrase « l'auteur reste l'auteur… n'ont pas pour vocation d'écrire à votre place », dossier « Lire pour traverser » (13 livres de `public/jeux/lectures-deuil.json`, groupés par genre), encadré « Vous avez publié un livre ? » (`OFFRE_ACTIVE`, `PLACES_OFFRE`, bouton « Nous écrire » = mailto vers `IDENTITE_EDITEUR.email`, désormais exportée de `PagesLegales.jsx`), pied de page (mode d'emploi, mentions, CGV, confidentialité). Couleurs explicites (mode sombre forcé). **Pas encore construit** : le dépôt de fiche par les auteurs, la validation et le code promo automatique (aujourd'hui l'offre passe par un message à l'adresse de contact, puis un code créé à la main dans Administration), le décompte réel des 30 places, les fiches des auteurs de Joseph, la liste par thèmes. **À savoir** : le choix des 13 livres du dossier suit une sélection éditoriale lue sur Fnac.be (faits seulement, textes réécrits) ; pour une page publique, la compléter par des livres choisis par Joseph est plus prudent. Cette page est aussi celle que lisent les moteurs de recherche (ancien rôle de la page de connexion) : en tenir les textes exacts. Vérifié (navigateur, 360 et 1280 px, sombre forcé) : accueil par défaut, 13 fiches, offre, mailto, aller-retour accueil ↔ connexion, CGV, les 4 règles d'orientation, aucun débordement, aucune erreur JS ; `vite build`. NON testé : dans l'app complète avec un vrai Supabase (App.jsx rend bien `EntreePublique`, mais le test a porté sur le composant seul), téléphone réel, rendu côté moteurs de recherche. Textes en français seulement (i18n non branchée).

### Accueil publique : retour de Joseph, quatre boutons et vitrine des partenaires seulement (09/11/2026) — page d'accueil séparée ABANDONNÉE ensuite ; les données et règles de la vitrine restent valables
Retour (captures GSM) : (1) les trois cartes doivent utiliser les LOGOS existants (`logo-cursedit.png`, `logo-cursaudit.png`, `logo-cursdecision-v2.png`, mêmes couleurs et accroches que `EcranChoixEspace.jsx` — « les trois précédents » = CursEdit, CursAudit, CursDecision, pas la salle de jeux, désormais citée dans le texte du héros) ; (2) le dossier « Lire pour traverser » devient un QUATRIÈME BOUTON d'accès, avec le logo Æncre (`aencre-icone.png`), qui s'ouvre sur une page listant SEULEMENT les livres d'auteurs partenaires — les 13 livres de la sélection Fnac ne sont plus sur l'accueil (ils restent dans le jeu « Lire pour traverser », derrière la connexion) ; (3) l'encadré « Vous avez publié un livre ? » suit les quatre boutons. `Accueil.jsx` : `ESPACES`, `DOSSIERS` (un bouton par dossier ; ajouter un dossier = une entrée), `CarteAcces`, `PageDossier`, `Cadre` (en-tête). Les trois premiers boutons mènent à la connexion.
- **Données** : `public/vitrine/livres.json`, VIDE pour l'instant (page : « Les premières fiches arrivent bientôt »). Champs : `id`, `titre`, `auteur`, `annee?`, `accroche`, `presentation?`, `dossiers: ["deuil"]`, `couverture?` (`/vitrine/couvertures/…`), `lien?` (https seulement), `modeCreation?` (`seul` | `cursus`, affiché « déclaré par l'auteur » : Cursus ne vérifie rien), **`consentement` (AAAA-MM-JJ, date de l'accord écrit de l'auteur) OBLIGATOIRE** : le composant n'affiche JAMAIS une fiche sans cette date ni d'un autre dossier ; un lien non https n'est pas rendu. Contrôle : `node scripts/verifier-vitrine.mjs`. Ajouter une fiche = un commit (couverture dans `public/vitrine/couvertures/`) après réponse écrite de l'auteur.
- Vérifié (navigateur 360 / 1280 px, sombre forcé) : 4 boutons avec logos, ordre (encadré après les boutons), dossier vide, fiches de test (accord, autre dossier, lien `javascript:`), orientation, aucun débordement, aucune erreur JS ; `vite build`. NON testé : app complète avec un vrai Supabase, téléphone réel.

### Accueil : la connexion redevient l'accueil, on y AJOUTE l'accès au dossier (09/11/2026)
Décision de Joseph : la page d'accueil séparée faisait double emploi avec la page de connexion, dont la présentation (CursEdit, CursAudit, CursDecision, bouton Æncre « mode d'emploi, premiers pas ») « était complète » — « il suffit d'y ajouter cet accès complémentaire ». Fait : `PageConnexion` est de nouveau la première page pour tout visiteur (plus de `?accueil`, plus de règle d'orientation) ; elle reçoit `onDossier` et affiche, sous le bouton Æncre, un second bouton du même style « **Lire pour traverser** — dossier thématique, livres d'auteurs partenaires, offre pour les auteurs ». Ce bouton ouvre la page du dossier (`src/components/Vitrine.jsx` : `DOSSIERS`, `PageDossier`, `Cadre`, encadré d'offre ; contenu et règles de `public/vitrine/livres.json` inchangés, voir la section précédente) ; `src/components/Accueil.jsx` n'est plus qu'une enveloppe (`EntreePublique` : connexion ou dossier). Supprimés : les cartes d'accueil, la règle `veutLaConnexion`. Vérifié (navigateur 360 / 1280 px) : connexion en première page, présentation et bouton Æncre conservés, nouveau bouton, dossier vide + encadré d'offre, fiche avec accord seule affichée, retour, aucun débordement, aucune erreur JS ; `vite build`. NON testé : app complète avec un vrai Supabase, téléphone. L'encadré d'offre n'est visible qu'en ouvrant le dossier (non sur la page de connexion elle-même) : à revoir si Joseph le veut sur la connexion.

#### Offre visible sur la page de connexion (09/11/2026, retour de Joseph : « je ne vois pas l'encadré »)
Joseph a ouvert `cursus.pro/?accueil` (lien donné AVANT l'abandon de la page d'accueil séparée : ce paramètre n'a plus aucun effet) et n'a vu aucun encadré : l'offre n'était que dans le dossier. `PageConnexion` affiche maintenant, sous le bouton « Lire pour traverser », un encadré court « Auteur ? Un mois d'accès Initié offert (bêta) aux 30 premiers nouveaux auteurs dont le livre est présenté sur Cursus » + « En savoir plus » (ouvre le dossier). `OFFRE_ACTIVE` / `PLACES_OFFRE` exportés de `Vitrine.jsx` (un seul endroit à modifier, ou `OFFRE_ACTIVE = false` pour masquer l'offre partout). Vérifié (navigateur 360 px) ; NON testé dans l'app complète.

#### Page de connexion : une carte pour le dossier, l'aide Æncre sous le formulaire (09/11/2026, retour de Joseph)
Capture GSM : les deux cartouches Æncre empilées (aide + dossier) « ne sont ni esthétiques ni claires — l'aide devrait se présenter sous la connexion ». `PageConnexion` (`auth.jsx`) : (1) le bouton Æncre « mode d'emploi, premiers pas » (et son animation `.bouton-aencre` / `.aencre-avatar`) est maintenant SOUS le bouton « Se connecter » / « Créer le compte », avant la ligne « Vos données… » ; (2) le dossier et l'offre forment UNE seule carte sobre (liseré mauve, « Dossier thématique · Lire pour traverser », une phrase, « Auteur ? Un mois d'accès Initié offert… », lien « Découvrir le dossier et l'offre → »), placée sous la présentation des trois espaces, sans logo Æncre (réservé à l'aide). Vérifié (navigateur 360 px) : ordre carte → formulaire → aide, ouverture du dossier, aucune erreur JS ; `vite build`. NON testé dans l'app complète.

#### Deux accès INDÉPENDANTS, jeu « Au palmarès » caché (09/11/2026, clarification de Joseph — remplace la version précédente où le dossier ne listait que les partenaires)
Compris après un malentendu : (1) le **dossier thématique général** « Lire pour traverser » (cartouche, SANS logo, sous la présentation de la page de connexion) est une sélection éditoriale ouverte à tous, indépendante des partenaires : `PageDossier` (`Vitrine.jsx`) liste, par genre, les livres de `public/jeux/lectures-deuil.json` — 15 fiches : les 13 de l'article lu sur Fnac.be + **Vivre vite** (Brigitte Giraud) et **Tout le bleu du ciel** (Mélissa Da Costa), tirés de la liste du jeu de livres (`livres.json`, faits que Claude connaît) pour ne pas suivre qu'une seule source ; le jeu « Lire pour traverser » utilise le même fichier (textes dynamiques : plus de « treize » en dur) ; (2) un **encadré lisible** « Vous avez publié un livre ? » (offre : un mois d'Initié, 30 places, `OFFRE_ACTIVE` / `PLACES_OFFRE`) donne accès à `PagePartenaires` : la vitrine des auteurs partenaires (`public/vitrine/livres.json`, toujours vide, une fiche n'apparaît qu'avec `consentement`) et l'encadré complet avec « Nous écrire ». Ordre de la page de connexion : présentation, cartouche, encadré, formulaire, aide Æncre (sous la connexion). `Accueil.jsx` (enveloppe) : `page` = null | dossier | partenaires. Les fiches partenaires n'ont plus besoin d'appartenir à un dossier pour s'afficher (`dossiers` reste exigé par `verifier-vitrine.mjs`, réservé à un usage futur).
**Jeu « Au palmarès » caché** (`cache: true` dans `JEUX`, `SalleDesJeux.jsx` : absent de la liste, `?jeu=palmares` ignoré, `palmares.json` n'est plus téléchargé) parce que ses données (Top 200 Edistat, semaine 39) ne sont pas à jour ; **tant qu'il est caché la ligne de rang de ventes de la fiche de fin de manche de « Devine le livre » est masquée aussi** (`AFFICHER_PALMARES = false` : 21 fiches sur 48 citaient la semaine 39). Mise à jour automatique envisagée par Joseph via un accord avec des distributeurs (comme Fnac) : rien de construit, aucune source ni condition connue ; `scripts/importer-palmares.mjs` existe pour une saisie hebdomadaire manuelle. Réserve juridique inchangée : `public/jeux/palmares.json` (200 lignes Edistat) est toujours SERVI publiquement même si le jeu est caché — le sortir de `public/` ou le supprimer est possible si Joseph le décide. Vérifié (navigateur 360 / 1280 px, sombre forcé) : ordre des éléments, cartouche sans image, dossier à 15 livres, accès aux partenaires, fiche avec accord seule, retour, aucun débordement, aucune erreur JS ; `vite build` ; `verifier-lectures` / `verifier-vitrine`. NON testé : app complète avec un vrai Supabase, téléphone.

#### Fichier Edistat retiré de `public/` (09/11/2026, décision de Joseph : « oui, retire le fichier Edistat du dossier public »)
`public/jeux/palmares.json` (les 200 lignes du Top 200, semaine 39) est déplacé vers **`scripts/donnees/palmares-semaine-39-2026.json`** (hors de `public/`, donc plus servi par cursus.pro) ; `scripts/importer-palmares.mjs` et `scripts/verifier-palmares.mjs` pointent sur le nouveau chemin ; `chargerPalmares()` (`jeuPalmares.js`) échoue avec un message clair (le jeu « Au palmarès » est de toute façon caché). **Pour réactiver le jeu** : il faudra une source de données AUTORISÉE ET à jour, puis la republier dans `public/jeux/palmares.json` (ou charger le fichier autrement). **Limite** : le fichier reste dans l'historique git du dépôt et dans `scripts/donnees/` ; le retirer de `public/` empêche seulement sa mise à disposition publique sur le site (les copies déjà téléchargées, et d'éventuelles copies en cache de Vercel / des navigateurs, ne sont pas rappelées). Pour l'effacer aussi de l'historique, il faudrait réécrire l'historique git (non fait, non demandé).

#### Champ « Code promotionnel » élargi (09/11/2026)
`GrillePaliers.jsx` : le champ (260 px fixes, 13 px) devient pleine largeur jusqu'à 460 px, corps de texte 16 px (évite le zoom automatique du navigateur mobile à la saisie), `aria-label`, correction automatique coupée (`autoCorrect="off"`, `spellCheck={false}`, `autoCapitalize="characters"`) : sur mobile elle pouvait modifier un code à accents ou à « % ». Même réglage de saisie sur le champ de CursAudit (déjà flexible). Vérifié (navigateur 360 / 1280 px, sombre forcé) : le code `ANNIELALÉ-100%-SMDD` tient entièrement dans le champ, aucun débordement ; `vite build`. NON testé : clavier mobile réel.

### Mode d'emploi mis à jour : « Démarrer en 5 minutes » + section 6 (09/11/2026)
`ModeEmploi.jsx` et `docs/mode-emploi.md` (toujours à garder identiques) : (1) nouvelle section **« Démarrer en 5 minutes »** (7 étapes pour une débutante : compte et e-mail de confirmation, espace CursEdit, accès par abonnement OU code — case « Code promotionnel » avant « Choisir » —, « Mes projets › + Nouveau projet » et questionnaire, partie / chapitre et témoin « Sauvegardé » / « NON ENREGISTRÉ », Co-pilote et Ctrl+K, aide) + encadré des trois choses à savoir ; (2) corrections de passages devenus FAUX : encadré « CursAudit ne voit aucune image » (depuis le 17/10 les images d'un .docx importé sont lues, jusqu'à 3 par unité — migration SQL à exécuter, chaîne complète non testée en réel), « sauvegardé toutes les 30 secondes », « Titres H1 à H6 » ; (3) section **6 « Fonctions utiles à connaître »** (ruban, styles, règle, recherche, atteindre, ne rien perdre, assistants IA, « + » du Co-pilote, téléphone, jeux, pauses, dossier et offre) rédigée en version COURTE à partir de `docs/a-integrer-au-mode-emploi.md`, dont les entrées détaillées sont déplacées sous « Déjà intégré » (elles restent la référence) ; « Au palmarès » volontairement non cité (caché). Vérifié : page rendue à 360 et 1280 px (7 étapes, section 6, pas de défilement horizontal, aucune erreur JS), `vite build`. **NON vérifié dans l'appli connectée** : chaque libellé de bouton cité (je n'ai pas pu parcourir l'app complète avec un vrai compte) — Joseph est invité à relire. La règle permanente (une entrée dans la file d'attente à chaque changement visible) reste valable.

### Vue projet sur mobile : barre d'actions coupée à droite (09/11/2026, retour de Joseph, capture GSM)
Dans la vue d'un projet (« Univers », structure du manuscrit), la barre du haut (Exporter en Word, Dossier de création, format, puis à droite Incorporer de la matière, Importer, Questionnaire, Supprimer) sortait de l'écran sans défilement possible : le conteneur de la vue est en `overflow: hidden` et la barre n'avait pas de retour à la ligne. Corrigé (`App.jsx`, vue « projet ») : `flexWrap: "wrap"` sur la barre et sur ses deux groupes (`minWidth: 0`). Vérifié sur une MAQUETTE de la barre (mêmes styles) à 392 px : avant, boutons jusqu'à x = 788 ; après, tous dans l'écran (x ≤ 368) ; `vite build`. NON vérifié dans l'application complète ni sur un vrai téléphone. Sur mobile la barre prend plusieurs lignes : si Joseph la juge trop haute, passer les actions rares (Supprimer, Questionnaire) dans un menu « ⋯ ». Autres vues à contrôler de la même façon si signalé : Tableau de bord, Carnet d'idées, Mes audits.

### Fiche d'auteur : à remplir en ligne ou à télécharger (09/11/2026, retour de Joseph : « l'auteur n'a pas accès à la fiche »)
`src/lib/ficheAuteur.js` (PUR sauf `telechargerFicheVierge`) + `src/components/FicheAuteur.jsx`, intégrée à l'encadré « Vous avez publié un livre ? » de la page des auteurs partenaires (`Vitrine.jsx`, `EncadreAuteurs`). (1) **Remplir en ligne** : 14 champs (`CHAMPS`) + mode de création déclaré + e-mail de réponse facultatif + case d'accord ; obligatoires : titre, nom, accroche, accord (+ lien d'achat en https s'il est rempli) ; « Préparer mon e-mail » ouvre un `mailto:` vers `IDENTITE_EDITEUR.email` avec le texte de la fiche (accord et date du jour inclus) ; « Copier la fiche » en secours (un `mailto` long peut être coupé ou ne rien ouvrir sans messagerie configurée) ; **aucune donnée n'est envoyée à un serveur**. (2) **Télécharger** : `fiche-livre-cursus.docx` généré dans le navigateur (`docx`, import dynamique), mêmes champs, cases à cocher, accord, adresse de retour. La couverture ne peut pas être jointe depuis le formulaire (dit à l'écran) : pièce jointe de l'e-mail. Ensuite, côté Joseph : ajouter la fiche dans `public/vitrine/livres.json` avec `consentement` = date de l'accord (voir `verifier-vitrine.mjs`). Vérifié (navigateur 360 px, sombre forcé) : formulaire, champs obligatoires signalés, lien http refusé, copie (titre, « Accord : OUI », date), téléchargement d'un .docx valide (titre, accord, 4 cases ☐ lus dans le XML), aucun débordement, aucune erreur JS ; `vite build`. NON testé : l'ouverture réelle de la messagerie (mailto) sur téléphone / ordinateur, l'ouverture du .docx dans Word. **Suite possible, non faite** : dépôt direct sur le site (table Supabase en insertion publique, validation dans Administration, limitation anti-spam, téléversement de la couverture) — demande une migration SQL à exécuter par Joseph.
### Mots de deux lettres de l'ODS ajoutés au dictionnaire (10/11/2026)
Cas réel de Joseph (partie sur mobile, tirage « G » seul) : le solveur ne trouvait rien car Dicollecte n'a pas plusieurs mots de 2 lettres de l'ODS. Ajoutés (13) : AY BA BE BI DA KA KI OM OX PO US YE YO — liste dans `scripts/donnees/mots-ods-2-lettres.txt`, fusionnée par `preparer-dico-scrabble.mjs` (donc conservée à la régénération) et déjà insérée dans `mots-fr.txt`. **GI et GU sont volontairement ABSENTS** (Joseph : refusés par l'ODS de son jeu) ; ne jamais les ajouter. Preuve par la partie réelle : BE, AY, KA valides. Les autres viennent de la MÉMOIRE de Claude, NON vérifiés (Wikipédia/FFSC/Wiktionnaire inaccessibles depuis le dev) : à contrôler si un mot est refusé en jeu, et ZA, ZE, TI, TO (doutes) n'ont PAS été ajoutés. `US` était dans la liste des abréviations interdites mais l'ajout le rétablit.

### Mode Auto du Co-pilote corrigé + libellés de la voix en durée d'écoute (15/11/2026)
Question de Joseph : « Mode auto-analyse (10 min) ? ». Défaut probable (lecture du code, NON mesuré en réel) : l'effet du minuteur dépendait de `analyser`, qui change à chaque frappe → minuteur recréé + analyse relancée à chaque pause de frappe. Corrigé (`CopiloteIA.jsx`) : minuteur dépendant seulement de `[modeAuto, onglet]`, dernière version lue via `analyserRef` / `texteAutoRef` ; une relance de 10 min est SAUTÉE si le texte est identique à celui de la dernière analyse automatique ; la bannière affiche « Prochaine analyse dans ~N min, seulement si le texte a changé ». Cartes de tarification (`contenuPaliers.js`) : « Lecture à voix haute de votre texte : environ 1 h d'écoute par mois (60 000 caractères) » (10 min / 30 min / 1 h / 2 h 30 ; 1 000 car. ≈ 1 min, estimation). Les chiffres = quota de LECTURE À VOIX HAUTE seulement, aucun rapport avec la taille écrite ou auditée. Vérifié : `vite build` seulement ; NON testé dans le navigateur.

### Mention « prix maintenu » sur Initié, Auteur, Studio (15/11/2026)
Demande de Joseph : ajouter aux trois cartes « accès à ce prix maintenu une fois CursDecision opérationnel (les nouveaux arrivés devront ajouter 12 € à ce prix) » (`contenuPaliers.js`). Texte seulement : AUCUN mécanisme de prix n'est construit (Stripe, grille réservée aux abonnés existants) ; la date de bascule et ce qui définit un « ancien » abonné restent à décider avant l'application. Vérifié : `vite build` seulement.

### Logo CursDecision grisé (15/11/2026)
Demande de Joseph : « griser le logo cursdecision » (espace pas encore opérationnel). `filter: grayscale(1)` + opacité 0,55 sur le logo de l'écran de choix d'espace (`EcranChoixEspace.jsx`) et sur sa pastille dans les cartes de tarification (`GrillePaliers.jsx`). À retirer quand CursDecision sera opérationnel. Le texte et le lien de la carte restent inchangés. Vérifié : `vite build` seulement.

### CursDecision : logo en couleur sur l'écran de choix, mention « en phase de lancement » (15/11/2026)
Précision de Joseph : sur la page de garde (écran de choix d'espace) le logo CursDecision reste en couleur — on ne peut pas le lancer de là ; on y découvre qu'il est en phase de lancement. Le grisage reste sur la pastille des cartes de tarification seulement. Encadré vert « En phase de lancement » ajouté en tête de `CursDecisionPage.jsx` (à retirer à l'ouverture). Vérifié : `vite build` seulement.

## Changement de formule au prorata (15/11/2026)
Demande de Joseph : un abonné (notamment annuel, ex. Essentiel 169 € pris depuis 2-3 mois) peut passer à la formule supérieure SANS additionner les coûts. Choix retenu avec lui : **remise au prorata, UNE écriture et UN paiement** (Stripe déduit le temps non utilisé de l'ancienne formule et facture la différence) plutôt que note de crédit + facture au prix plein + remboursement (deux documents, remboursement après vérification du paiement).
- `supabase/functions/changer-formule/index.ts` (**à DÉPLOYER**, secrets déjà en place) : `apercu` (montants lus sur la facture à venir de STRIPE, rien n'est modifié ; seules les lignes dues maintenant sont comptées) puis `confirmer` (même `date_calcul`, valable 15 min) avec `proration_behavior: always_invoice` et `payment_behavior: error_if_incomplete` (paiement refusé = rien de modifié). Identité par le jeton ; seul l'abonnement actif DE CE COMPTE ; montée seulement (rang supérieur). **TOUJOURS une nouvelle période dès aujourd'hui au PRIX PLEIN de la nouvelle formule, moins le crédit de la part non utilisée de l'ancienne** (`billing_cycle_anchor: now`). Modèle de Joseph, qui a corrigé ma première version (date anniversaire conservée, prorata sur le seul temps restant : ma phrase « il paie ensuite le prix plein » était ambiguë) : formule à 29 € dont 9 € non utilisés → formule à 49 € : il paie 49 − 9 = 40 €. Ex. Essentiel annuel 169 € utilisé 3 mois → Initié 249 € : crédit ≈ 126,75 €, à payer ≈ 122,25 €, nouvelle année dès ce jour. Le crédit est calculé au TEMPS (jours restants), pas à l'usage. Le webhook `customer.subscription.updated` (existant) met `abonnements.palier` à jour. TABLE `price_id → rang` dans le fichier : à garder synchronisée avec `prix-stripe-config.mjs` et `PALIERS` de `stripe-webhook`.
- Client : `src/lib/changerFormule.js`, `ChangerFormule.jsx` (fenêtre : lignes de crédit/débit, « À payer maintenant », date de renouvellement, Confirmer/Annuler), `GrillePaliers` reçoit `formuleActuelle` (lue par `Tarification.jsx` dans `abonnements`) : « ✔ Votre formule actuelle », « Passer à X » pour les rangs supérieurs, « Pour redescendre, écrivez-nous » pour les inférieurs. Sans abonnement actif (porte d'entrée, page de lancement) : grille inchangée.
- Limites : **redescendre n'est pas fait** (devrait prendre effet à l'échéance, via un calendrier d'abonnement Stripe) ; un abonné ANNUEL doit basculer le sélecteur sur « Annuel » avant de cliquer (sinon c'est le prix mensuel qui est visé ; la fenêtre dit la durée de la nouvelle période) ; abonnement porté par un code 100 % sans moyen de paiement enregistré : la montée sera refusée (« vérifiez votre moyen de paiement ») ; TVA non traitée (montants tels que Stripe les calcule) ; mode TEST de Stripe.
- Vérifié : syntaxe de la fonction (esbuild), `vite build`, grille + fenêtre dans un navigateur à 360 px avec réponses SIMULÉES (formule actuelle, 3 boutons « Passer à », aperçu simulé, confirmation envoyée avec la `date_calcul`, rappel de rechargement, pas de débordement). **NON testé contre Stripe** : la facture à venir (filtre des lignes), la mise à jour réelle, le refus de paiement, le webhook ; à essayer en mode test avec un abonnement annuel avant l'ouverture.

### Règle « changement de formule définitif, sans remboursement » (15/11/2026)
Règle de Joseph, confirmée : on ne peut que MONTER de formule en cours de période ; le passage est irrévocable et jamais remboursé ; à l'échéance, libre choix de la formule. Appliqué : texte sous les formules inférieures de `GrillePaliers.jsx` (sa formulation) ; encadré « Ce changement est définitif » et **case obligatoire** « Je demande l'exécution immédiate du service et je reconnais perdre mon droit de rétractation pour ce changement de formule » dans `ChangerFormule.jsx` (le bouton de paiement reste désactivé tant qu'elle n'est pas cochée) ; paragraphe « Changement de formule » dans l'article 6 des CGV (`PagesLegales.jsx`, date de mise à jour passée au 15/11/2026). **À faire valider par l'avocat** : la clause, l'exception à la rétractation (art. VI.53 CDE) et le recueil de l'accord ; la souscription INITIALE par Stripe Checkout ne recueille toujours aucun accord de ce type (à traiter, p. ex. texte de consentement Stripe `consent_collection`/`custom_text`). Vérifié : `vite build` seulement.

### Tarifs : engagement affiché au mensuel seulement, mention de bas de page corrigée (15/11/2026)
Retour de Joseph : « Engagement 3 mois minimum » (Découverte) ne doit pas apparaître sur la formule ANNUELLE (`GrillePaliers.jsx` : affiché seulement quand le sélecteur est sur « Mensuel »). La mention « Tous les prix sont indiqués hors TVA. Résiliable à tout moment (hors engagement Découverte) » était fausse : les CGV (art. 4) disent TVA 21 % INCLUSE, et l'annulation prend effet à la fin de la période payée sans remboursement. Nouveau texte : « TVA comprise (21 %). Annulation possible à tout moment, effective à la fin de la période déjà payée, sans remboursement. Seule la formule Découverte mensuelle comporte un engagement de 3 mois. » À confirmer par Joseph : prix réellement TTC dans Stripe (le code ne le dit pas) ; si les prix Stripe sont HT, corriger CGV ET ce texte. Vérifié : `vite build` seulement.

### Précision de la règle de changement de formule (15/11/2026)
Joseph : « tout passage au tarif inférieur en cours est impossible, sinon à la fin de l'abonnement ; la formule plus complète se fait au prorata temporis ». Conforme au code (montée seulement ; crédit de la part non utilisée de l'ancienne formule calculé au temps). Message de refus de `changer-formule` aligné (plus de « écrivez-nous ») : « impossible en cours de période ; à la fin de votre abonnement, choix libre ». **À REDÉPLOYER** avec la fonction. Pas de mécanisme de descente programmée (le client choisit à l'échéance, comme pour un nouvel abonnement).

### Co-pilote : « Copier » et « Insérer dans le texte » sur chaque réponse du fil (15/11/2026)
Retour de Joseph : dans la colonne de droite, plus de bouton pour reprendre le texte proposé (« source d'erreur » : copier-coller à la main). Constat (historique git et code) : les réponses du FIL de dialogue n'ont JAMAIS eu de bouton (seules les cartes Suggestion / Cohérence / Références, la page blanche et les titres avaient « ⧉ »), et aucune insertion directe vers le chapitre n'existait nulle part dans le Co-pilote. Ajouté : `ActionsReponse` (`CopiloteIA.jsx`) sous chaque réponse du Co-pilote (hors attente) : « 📋 Copier » (presse-papiers, repères `[L12]` retirés) et « ↪ Insérer dans le texte » → événement `cursus-inserer-texte` écouté par `Editeur.jsx` : le texte est ajouté APRÈS la sélection / au curseur (jamais à la place d'un passage), en paragraphes (`\n\n` = nouveau paragraphe, `\n` = saut de ligne), Ctrl+Z annule ; refusé en lecture seule (message « Rien inséré »). Interprétation à confirmer : Joseph parlait peut-être d'une autre zone (cartes d'analyse, page blanche) ; seules les réponses du fil recevaient ni copie ni insertion. Pas fait : remplacer un passage précis par la proposition (existe pour la Correction rapide / l'Avis sur le fond via `RemarqueAvecProposition`), « Insérer » sur les cartes d'analyse. Vérifié : `vite build` seulement ; NON testé dans le navigateur.

### Mention de bas de page des tarifs : renouvellement tacite (15/11/2026)
Texte fourni par Joseph (`GrillePaliers.jsx`) : « Tous les prix sont indiqués hors TVA. Le renouvellement de l'abonnement annuel est tacite 30 jours avant l'échéance. Mais vous pouvez annuler à tout moment : l'annulation prend effet à la fin de la période déjà payée. Seule la formule Découverte mensuelle comporte un engagement de 3 mois minimum. » **À préciser avec Joseph** : « tacite 30 jours avant l'échéance » est ambigu (rappel envoyé 30 jours avant ? date limite pour s'opposer ?). Rien n'est construit pour envoyer un rappel 30 jours avant (Stripe peut envoyer des rappels de renouvellement : réglage du tableau de bord, pas de code Cursus) ; les CGV (art. 5-6) ne mentionnent pas encore le renouvellement tacite : à aligner avec l'avocat. Vérifié : `vite build` seulement.

**CORRECTION (15/11/2026, Joseph : « hors TVA !!!! »)** : les prix sont HORS TVA. Ma correction précédente (« TVA comprise », tirée de l'article 4 des CGV) était fausse : c'est l'ARTICLE 4 DES CGV qui l'était (« toutes taxes comprises, TVA 21 % incluse »). Les deux textes disent maintenant « hors TVA » (`GrillePaliers.jsx`, `PagesLegales.jsx` art. 4 : « hors TVA. La TVA applicable (en Belgique, 21 %) s'ajoute au prix indiqué »). **NON vérifié** : que Stripe Checkout AJOUTE réellement la TVA au paiement (aucune configuration de Stripe Tax / de taux de TVA dans le code) ; si ce n'est pas le cas le client paie le prix affiché sans TVA, à régler dans le tableau de bord Stripe avant l'ouverture. Les montants du fichier `prix-stripe-config.mjs` sont donc des montants HT.

### TVA par pays (Stripe Tax) + rappel de renouvellement à 30 jours (15/11/2026)
Demandes de Joseph : (1) « la TVA est différente en fonction des pays, je ne peux la calculer qu'au moment de la commande » ; (2) le rappel envoyé 30 jours avant l'échéance d'un abonnement annuel « doit être construit ».
**TVA** : prix HORS TVA (déjà dans Stripe) ; solution = **Stripe Tax**. `creer-session-checkout` (**à REDÉPLOYER**) ajoute `automatic_tax`, `billing_address_collection: required`, `tax_id_collection` (n° de TVA des entreprises → autoliquidation) **seulement si le secret `STRIPE_TAX_ACTIF` vaut « oui »** (sinon la création de session échouerait pour TOUS les paiements tant que Stripe Tax n'est pas configuré) ; CursAudit : `tax_behavior: "exclusive"` sur ses prix dynamiques. **À faire par Joseph dans Stripe (Tax) AVANT d'activer** : adresse de l'entreprise (la future société), « comportement fiscal par défaut = hors taxe » (les Prix existants ont `tax_behavior` non défini), enregistrements fiscaux (Belgique ; guichet unique OSS pour vendre à des particuliers de l'UE — démarche auprès de l'administration fiscale belge, à voir avec le comptable ; hors UE selon les pays), catégorie de produit (service numérique / SaaS) ; puis secret `STRIPE_TAX_ACTIF=oui`. Stripe Tax est payant (frais par transaction). Affichage : bas de page des tarifs, fenêtre de changement de formule et CGV art. 4 disent « hors TVA, TVA du pays ajoutée à la commande ». Le montant de la montée de formule affiché est HORS TVA ; la TVA s'ajoute sur la facture réelle. **NON testé contre Stripe.**
**Rappel de renouvellement** : `supabase/functions/rappel-renouvellement/index.ts` (**à DÉPLOYER**) + `2026-11-15-rappels-renouvellement.sql` (**à exécuter**, table d'anti-doublon) : liste les abonnements ANNUELS actifs (hors résiliation programmée) dont l'échéance tombe dans 25 à 31 jours, réserve le rappel dans la table (un par abonnement et par période), lit le montant exact de la prochaine facture chez Stripe (TVA comprise si Stripe Tax actif) et envoie l'e-mail via **Resend** (nouveau service : compte + domaine `cursus.pro` à vérifier, secrets `RESEND_API_KEY`, `CRON_SECRET`, facultatifs `EXPEDITEUR`, `CONTACT`). **À planifier une fois par jour** (Supabase › Edge Functions › planification, ou pg_cron) en envoyant l'en-tête `x-cron-secret`. Le texte dit comment annuler (écrire à l'adresse de contact : la résiliation n'est pas en libre-service, voir CGV art. 6). Provisoire équivalent sans code : réglage Stripe « rappels de renouvellement » (tableau de bord › Facturation). CGV art. 6 : paragraphe « Renouvellement des abonnements annuels » ajouté (à valider par l'avocat). Vérifié : syntaxe des deux fonctions (esbuild), `vite build` ; **NON testé** : Stripe, Resend, planification.

### Annulation en libre-service + fiche TVA/OSS (15/11/2026)
Demande de Joseph : bouton d'annulation. `supabase/functions/gerer-abonnement/index.ts` (**à DÉPLOYER**) : actions `etat` / `annuler` / `reactiver` (identité par le jeton ; abonnement actif de CE compte) ; l'annulation = `cancel_at_period_end` (accès complet jusqu'à la fin de la période payée, sans remboursement, CGV art. 5-6) ; **Découverte MENSUEL** : engagement de 3 mois → `cancel_at` = fin du 3e mois si l'abonné est dans ses 3 premiers mois ; le webhook `customer.subscription.deleted` passe à « annulé » à l'échéance ; « Reprendre mon abonnement » possible tant qu'il n'est pas terminé. UI : `GererAbonnement.jsx` (bloc « Mon abonnement » au-dessus de la grille, `Tarification.jsx` : prochain renouvellement / date de fin, confirmation avec rappel de la règle). `changerFormule.js` exporte `appelerFonction(nom, corps)`. CGV art. 6 : annulation dans l'application OU par écrit. Vérifié : syntaxe de la fonction, `vite build`, bloc rendu à 360 px avec réponses SIMULÉES (état → annuler → reprise, aucune erreur JS). **NON testé contre Stripe** (`cancel_at`, `cancel_at: ""` pour reprendre, date de fin d'engagement). Pas de remboursement ni d'annulation immédiate.
**Frais de Stripe Tax répercutés hors Belgique** (demande de Joseph) : NON fait, volontairement — suppléer le prix selon le pays du client est risqué (règlement européen contre le blocage géographique 2018/302 : conditions/prix différents selon la résidence ; transparence du prix final aux consommateurs) et ne suit pas le coût réel (Stripe Tax facture aussi les ventes belges dès qu'il calcule leur TVA). Recommandation : absorber ce coût (ou l'inclure dans le prix de base pour tous). À trancher avec l'avocat si Joseph y tient.
**Guichet unique OSS** : `docs/tva-guichet-unique-oss.md` (fiche de préparation, PAS un avis fiscal). Claude ne peut rien déclarer à l'administration ; l'inscription OSS exige que la société existe avec un n° de TVA belge.

### « 📊 Usage IA » : mesurer le coût réel d'une analyse (15/11/2026)
Contexte : la marge des abonnements n'a pas pu être recalculée (calcul antérieur introuvable ; le tableau CursAudit donne 0,013 €/unité de ≈ 1 paragraphe, pas le coût d'une analyse du Co-pilote). Joseph ne pouvait pas ouvrir Supabase (connexion GitHub perdue) : écran dans Cursus (`UsageIA.jsx`, entrée de menu « Usage IA », propriétaire seulement) qui lit `usage_ia` côté client (lignes visibles par la RLS : au minimum les siennes) et affiche par modèle appels, tokens moyens entrée/sortie/cache, médiane, p90 ; bouton « Copier le tableau ». Aucun tarif figé. Suite : à partir de ces tokens et des tarifs officiels, coût par analyse → coût par abonné au quota → marge par formule, à ranger dans `docs/pricing/`. Vérifié : `vite build` seulement ; NON testé avec de vraies données (colonne `created_at` supposée, utilisée ailleurs dans api.js).

Complément : l'écran « Usage IA » affiche aussi la table `quotas_paliers` (tokens_mensuels par formule), absente du dépôt (créée dans Supabase), pour calculer le coût maximal exact par formule.

### Quotas de tokens relevés (15/11/2026)
`2026-11-15-quotas-tokens-paliers.sql` (**à exécuter par Joseph**) : Découverte 1 750 000, Essentiel 2 330 000, Initié 2 920 000 tokens/mois, pour que « 150 / 200 / 250 analyses » (cartes) soient vraies (une analyse moyenne = 11 666 tokens, mesuré). Avant : 100 000 / 500 000 / 1 500 000 (≈ 9 / 43 / 129 analyses). Calcul et marges : `docs/pricing/marge-abonnements-2026-11-15.md`. Si on change un quota : modifier AUSSI le texte de `contenuPaliers.js`.

### « Illimité » retiré d'Auteur et Studio + définition d'une analyse (17/11/2026)
Décision de Joseph : Auteur = 500 analyses/mois (2 × Initié), Studio = 1 000 (quota PARTAGÉ entre ses utilisateurs, décision du 17/11 : 2 × Auteur) ; texte `contenuPaliers.js` (« Analyses IA illimitées » supprimé), note de bas de carte de Découverte définissant une analyse (`note`, rendue par `GrillePaliers.jsx`, astérisque sur « 5 analyses IA / jour* »). `2026-11-17-quotas-auteur-studio.sql` (**à exécuter par Joseph**) : Auteur 5 830 000, Studio 11 670 000 tokens (marges si consommé en entier ≈ 62 % / 55 %). Utilisateur supplémentaire Studio, au choix : +12 €/mois pour +250 analyses (coût max ≈ 8,3 €) ou +24 €/mois pour +500 (≈ 16,5 €), marge ≈ 31 % hors frais Stripe. **TEXTE SEULEMENT** : aucun prix Stripe ni mécanisme n'ajoute ces utilisateurs ni leur quota ; le quota partagé du compte reste 11 670 000.

### Note pour l'avocat : revente de places Studio (17/11/2026)
`docs/note-avocat-revente-studio-2026-11-17.md` (+ .docx) : modèle de revente (utilisateurs supplémentaires +12 €/+250 analyses ou +24 €/+500), 9 questions (contrat, RGPD, TVA, responsabilité). Rien de construit côté code ; à envoyer par Joseph.

### Préavis de non-renouvellement (annuel) + convention Studio v1.1 + PASSAGE OBLIGÉ fournisseurs d'IA (17/11/2026)
Décision de Joseph : un abonnement ANNUEL ne peut être annulé (non renouvelé) qu'au plus tard 30 jours avant l'échéance, mais à tout moment avant ; il va à son terme sans remboursement. `gerer-abonnement` (**à REDÉPLOYER**) refuse passé ce délai (`preavis_depasse`) et renvoie `limite_annulation` / `annulation_possible` ; `GererAbonnement.jsx` affiche la date limite ; `rappel-renouvellement` (**à REDÉPLOYER**, fenêtre 46 à 40 jours) cite cette date ; CGV art. 6 mises à jour. MENSUEL : annulation à tout moment (un préavis de 30 jours n'aurait aucun sens sur 30 jours). **À faire valider par l'avocat** : un préavis de non-renouvellement envers des CONSOMMATEURS (le bouton s'applique à tout abonné annuel, pas seulement aux Partenaires Studio). `docs/convention-partenariat-studio-v1.1-2026-11-17.md` (+ .docx) = convention corrigée (quota mutualisé, prix, 13.2, 14.2-14.3, 6.6, 9.7, juridiction = siège). **RÈGLE PERMANENTE** : la vérification des réglages de conservation / entraînement chez Anthropic ET OpenAI est un PASSAGE OBLIGÉ (`docs/liste-lancement.md` § 0.0) : rappeler à Joseph à chaque ouverture de session tant que les dates ne sont pas notées, et ne jamais déclarer le lancement « prêt » avant. Vérifié : `vite build` et syntaxe des deux fonctions ; NON testé contre Stripe.

### Pause d'abonnement mensuel (17/11/2026)
Demande de Joseph (« comme chez Audible : suspendre jusqu'à 3 mois et ne rien perdre en reprenant »), règles par défaut validées (« go ») : MENSUEL seulement ; 1 à 3 mois ; une pause par 12 mois ; pas pendant l'engagement de 3 mois de Découverte ; COMMENCE À LA FIN DE LA PÉRIODE PAYÉE ; pendant la pause lecture seule, IA coupée, rien facturé ; reprise automatique ou anticipée (nouvelle période payée aussitôt) ; annulation possible pendant la pause (arrêt immédiat, rien n'étant facturé). **AUCUNE migration** : Stripe `pause_collection` (`behavior: void`, `resumes_at` = échéance de reprise − 1 jour) + métadonnées d'abonnement `pause_debut` et `derniere_pause_le`. `gerer-abonnement` (actions `pauser` / `reprendre`, **à REDÉPLOYER**) ; `stripe-webhook` (**à REDÉPLOYER**) passe `abonnements.statut` à « pause » à `pause_debut` (le statut Stripe reste « active » pendant la pause) et revient à « actif » à la reprise ; `creer-session-checkout` (**à REDÉPLOYER**) refuse un second abonnement aussi quand l'existant est en pause ; `statutAccès` (`api.js`) : motif `en_pause` = lecture seule ; bandeau dans l'éditeur ; `GererAbonnement.jsx` ; CGV art. 6 « Pause ». Les fonctions serveur qui exigent `statut = actif` (claude-prox, lire-texte…) coupent donc l'IA et la voix pendant la pause sans autre changement. **Limites / NON TESTÉ contre Stripe** : le déclenchement de `customer.subscription.updated` au passage de l'échéance (c'est lui qui bascule en « pause » ; sinon le statut reste « actif » jusqu'au prochain événement), la facture de l'échéance de reprise (bien encaissée ?), la reprise anticipée (`billing_cycle_anchor: now`), l'effet sur une facture déjà finalisée ; la « une pause par an » vit dans les métadonnées de CET abonnement (annuler puis se réabonner la remet à zéro) ; formuleActive / changement de formule ne reconnaissent pas un abonnement en pause (« Passer à » indisponible pendant la pause). À valider avec l'avocat : la pause conserve le prix (avantage vs « prix maintenu » des cartes). Vérifié : `vite build` et syntaxe des trois fonctions.

### Passage obligé : vérification faite côté documentation (17/11/2026)
Lecture de https://support.claude.com/en/articles/15425695-covered-models : « modèles couverts » = Mythos 5 / 5.1 / 5.2 (accès limité) et **Fable 5 / 5.1 / 5.2** → prompts et réponses conservés AU MOINS 30 jours, aucun zéro-conservation en espace de travail ; tous les autres modèles (dont Sonnet 5 / 5.5, Opus 5.5, Haiku 5.5, Sonnet 4.6) restent sous les réglages de conservation habituels (par défaut non conservés selon la doc API). Cursus propose `claude-fable-5-1` (registre `modeles_ia`, crédits requis) : `MODELES_CONSERVATION_30J` (`modelesIA.js`) → pastille « Conservé 30 j par le fournisseur » et phrase dans le menu de la Question rapide ; phrase ajoutée à la politique de confidentialité (à faire valider par l'avocat). OpenAI : pas d'entraînement par défaut ; journaux d'abus jusqu'à 30 jours pour le texte (GPT-4o) ; contrôles « zéro conservation » sur approbation. RESTE à Joseph : vérifier dans ses comptes qu'aucun partage de données n'est activé et noter les dates (`docs/liste-lancement.md` § 0.0). À REVÉRIFIER à chaque nouveau modèle ajouté au registre.

### Convention Studio v1.2 (18/11/2026)
`docs/convention-partenariat-studio-v1.2-2026-11-18.md/.docx` remplace la v1.1 (conservée) : CURSUS = HMS-i SA provisoire (adresse et BCE de `IDENTITE_EDITEUR`), changement de formule (2.8), TVA selon le pays (6.3), conservation 30 jours chez Anthropic (9.7), rappel de renouvellement ~45 j (13.2), pause mensuelle (13.2 bis), sous-traitants provisoires (annexe 2 D), état du passage obligé (Anthropic vérifié le 17/11, OpenAI à faire). Non validé par un avocat ; passages à valider marqués entre crochets. Vérifié : génération du .docx (pandoc) seulement.

### Convention Studio v1.3 (18/11/2026)
`docs/convention-partenariat-studio-v1.3-2026-11-18.md/.docx` = v1.2 + rédactions de remplacement fournies par Joseph pour les articles 2.8 (changement de formule, sans la clause de renonciation à la rétractation), 9.7 (fournisseurs d'IA : formulation générale), 13.1 (durée) et l'ajout à 13.2 bis (pause vs engagements envers les clients finaux). Les durées de conservation concrètes (Anthropic 30 jours…) sont déplacées dans l'annexe 2 D ; sous-traitants en annexe 2 E. Non validé par un avocat. Vérifié : génération du .docx (pandoc) seulement.

### Dictée de l'éditeur : boîte rognée dans la barre défilante (22/11/2026)
Retour de Joseph : la transcription de la dictée (🎙, `BoutonDictee`, `Editeur.jsx`) apparaissait dans « la bande étroite supérieure », quasi illisible, au lieu d'une boîte séparée. Cause : depuis le 02/11/2026 la barre d'outils du bureau défile horizontalement (`overflow`) ; la boîte était `position: absolute` DANS la barre et se retrouvait rognée à sa hauteur (41 px). Même piège que les palettes (déjà passées en `fixed`). Corrigé : boîte `position: fixed` ancrée sur le bouton (`placerBoîte`). **Règle** : tout popover ouvert depuis la barre d'outils doit être `fixed`. Vérifié : `vite build` SEULEMENT ; NON testé visuellement. Le micro de la zone de question du Co-pilote est une autre dictée (reconnaissance vocale du navigateur, `FilDialogue`), pas concernée.

### Dictée de l'éditeur refaite : aperçu en direct, pause, reprise (26/11/2026)
Retour de Joseph : avec la dictée (🎙, `BoutonDictee`, `Editeur.jsx`) « je ne vois rien pendant que je parle », aucune boîte de texte avant « Arrêter et transcrire » ; il voulait un aperçu en direct, pouvoir s'arrêter, corriger, REPRENDRE l'enregistrement à la suite, puis insérer. Refonte du composant : la boîte (fixed, 380 px) s'ouvre dès le clic. Machine d'états `idle → enregistrement → transcription → pause` ; `texte` = texte DÉFINITIF (modifiable en pause), `direct` = aperçu du passage en cours. **Aperçu en direct = reconnaissance vocale du navigateur (`SpeechRecognition` / `webkitSpeechRecognition`, Chrome / Edge) lancée en parallèle de `MediaRecorder`** ; relancée en boucle (250 ms) tant qu'on enregistre car Chrome la coupe au silence, arrêtée sur erreur durable (jamais en boucle serrée) ; une erreur de l'aperçu ne coupe JAMAIS l'enregistrement ; sans API (Firefox) la boîte le dit. « Pause » → `transcrire-audio` (OpenAI, inchangé) → le passage s'AJOUTE au texte déjà dicté (corrections manuelles conservées). L'aperçu n'est jamais inséré tel quel ; échec de transcription ou micro muet : message dans la boîte, texte déjà obtenu conservé, « Reprendre » sert de nouvel essai. `abandonRef` / `générationRef` : fermer pendant une prise ou une transcription n'ajoute plus rien après coup (bug de l'ancienne version). Fermeture (✕ ou micro) avec texte non inséré : `window.confirm`. Insertion : `insertContent(...).scrollIntoView()`. Vérifié dans Chromium (faux micro, `transcrire-audio` et reconnaissance SIMULÉS) : aperçu en direct visible, Pause → texte, correction manuelle, reprise → ajout à la suite, insertion dans le TipTap, fermeture en pleine prise sans effet tardif, aucune erreur JS ; `vite build`. NON testé : vrai micro, vraie reconnaissance du navigateur (latence, coexistence avec MediaRecorder sur Android), vrai OpenAI, la barre d'outils réelle. Le micro de la zone de question du Co-pilote reste une autre dictée (navigateur seul), non modifiée.

#### Dictée : 2e version sans attente (26/11/2026, retour de Joseph : « très lentement, impossible d'enregistrer à ce rythme, on perd le fil des pensées »)
Cause : tout était transcrit APRÈS le clic sur « Pause » (un seul gros fichier, le tout bloquant), et l'aperçu du navigateur peut être lent (déjà constaté sur le micro du Co-pilote). Refonte de `BoutonDictee` : **découpage automatique aux silences** (`surveillerSilences` : niveau RMS toutes les 100 ms, coupe après ≥ 2 s de parole puis ≥ 0,9 s de silence ; plafonds 28 s si silence ≥ 0,25 s et 45 s en dur ; un silence prolongé ne coupe pas) — un `MediaRecorder` PAR morceau (un fichier découpé au milieu d'un flux ne se décode pas), le suivant démarre aussitôt sur le même flux ; chaque morceau est transcrit EN ARRIÈRE-PLAN (`transcrireMorceau`, file `fileRef` : une à la fois, dans l'ordre) et AJOUTÉ à `texte` quand il revient ; « Pause » n'attend rien (statut `pause` immédiat, le dernier morceau arrive ensuite ; « Insérer » grisé « Un instant… » tant que `enAttente` n'est pas vide) ; l'aperçu en gris est attribué aux morceaux en attente (`apercuCoupeRef`) puis remplacé par le texte définitif ; un morceau en échec garde son aperçu non vérifié + message ; morceau < 3000 octets ignoré sans bruit (silence), message « Aucun son détecté » seulement si rien n'est jamais parti ni dicté. Statut `transcription` supprimé. Coût OpenAI inchangé en durée audio ; plus d'appels `usage_voix` (une ligne par morceau). Vérifié dans Chromium (faux micro avec un fichier parole/silence, `transcrire-audio` simulé avec 1,5 s de latence) : 3 morceaux envoyés PENDANT la prise de 14 s, Pause → « Reprendre » disponible en ~55 ms, reprise immédiate pendant la transcription du dernier morceau, ordre des passages respecté, insertion dans le TipTap, aucune erreur JS ; `vite build`. NON testé : vraie voix (seuil de silence 0,012 à régler selon le micro / le bruit de fond : une pièce bruyante ne coupe jamais avant 28 s), vraie reconnaissance du navigateur, vrai OpenAI (latence réelle par morceau), Safari / Android.

#### Dictée : exemple réel de Joseph, raccord des morceaux + morceaux sans parole (26/11/2026)
Exemple collé par Joseph (transcription d'une prise découpée) : points manquants et majuscules en milieu de phrase aux jointures (« …étayer ou plore le raisonnement Dans le temps… », « …pour exclure l'instant la fin est première… ») — chaque morceau était transcrit SANS rien savoir du précédent ; une phrase inventée en anglais (« Out of the books ») typique d'un morceau presque sans voix ; mots mal reconnus (« solitement », « plore », « Daquin », noms propres). Corrigé : (1) **contexte** — la fin du texte déjà obtenu (≤ 300 car.) est envoyée avec chaque morceau (`contexte`) et `transcrire-audio` (**à REDÉPLOYER ; sans redéploiement le champ est ignoré, rien ne casse**) la passe à OpenAI comme `prompt` (usage prévu : continuer un segment précédent : raccord, ponctuation, orthographe des noms déjà vus) ; (2) **morceau sans parole** — la durée de voix de chaque morceau est mesurée (`paroleRef`) : < 0,4 s → NON envoyé (message « Aucun son détecté » seulement si rien n'est jamais parti ni dicté). Vérifié (Chromium, faux micro à fichier audio, transcription simulée) : contexte transmis aux morceaux 2, 3, 4 (« Passage 1. Passage 2. »…), bip de 0,25 s suivi de silence → 0 appel et message affiché ; `vite build`, syntaxe de la fonction. **NON testé : l'effet réel du `prompt` sur la qualité** (vrai OpenAI) ; **NON résolus** : mots mal entendus (modèle `gpt-4o-mini-transcribe` ; `gpt-4o-transcribe` est plus fiable mais ≈ 2 × plus cher — décision de coût pour Joseph) et consignes dictées à voix haute (« entre guillemets pour pensée créatrice », « Je reprends ») : transcrites telles quelles, jamais exécutées (demanderait un passage de mise au propre par IA, à valider).

#### Dictée : codes vocaux « code + signe » (26/11/2026, demande de Joseph)
Joseph, devant l'exemple de dictée : « il manque un code pour signifier les signes et la ponctuation », puis sa proposition : un mot-clé devant chaque signe — « code guillemets », « code virgule », « code point », « code à la ligne », « code point d'exclamation », « code point d'interrogation », « code brackets » pour [ ]. `src/lib/codesVocaux.js` (PUR) : `appliquerCodesVocaux(brut, avant)` remplace UNIQUEMENT « code » + un mot de la liste (`CODES_SIMPLES` : `, . ? ! ; : …` et nouvelle ligne ; `CODES_PAIRES` : guillemets « », parenthèses, crochets / brackets, qui s'OUVRENT PUIS SE FERMENT à tour de rôle, la parité étant lue dans le texte déjà obtenu `avant`, plus les formes explicites « code ouvrez / fermez les guillemets », « guillemets ouvrants / fermants »). Sans « code » rien ne change (« un point de vue », « la virgule »). Une première version devinait « point » / « virgule » sans mot-clé (heuristiques sur les déterminants) : ABANDONNÉE, trop risquée. La ponctuation que le modèle a posée autour du code est absorbée (« Code virgule, je reprends » → « , je reprends »), `joindre(avant, nouveau)` colle la ponctuation au mot précédent et met la majuscule après une fin de phrase ; guillemets avec espaces insécables (« » à la française). Branché dans `BoutonDictee` (`Editeur.jsx`) : appliqué à chaque morceau transcrit (et à l'aperçu gris), case « Codes vocaux » (localStorage `cursus-dictee-codes`, activée par défaut), « Liste des codes » dans la boîte. **Insertion** : chaque « code à la ligne » coupe le paragraphe du chapitre (`splitBlock` + `insertContent`, commandes SÉPARÉES : un enchaînement `chain()` donnait `RangeError: Position out of range`). Vérifié : 22 cas du moteur (node) dont les phrases de Joseph, puis Chromium (faux micro, transcription simulée) : virgule, point, à la ligne, guillemets, point d'exclamation, insertion en 2 paragraphes, aucune erreur JS ; `vite build`. NON testé : comment OpenAI transcrit RÉELLEMENT « code point » (avec ou sans majuscule, tiret, virgule — le motif tolère espace, tiret, virgule, deux-points, mais un mot déformé comme « code poing » ne sera pas reconnu : voir le texte et corriger) ; « code à la ligne » fonctionne aussi dans les morceaux découpés par les silences (le saut de ligne final est conservé).

### Adresse technique cursus-seven.vercel.app : garde-fou de redirection (26/11/2026)
Retour de Joseph : le raccourci épinglé « cursus.pro » l'amenait sur `https://cursus-seven.vercel.app/`, un Cursus « vierge » (la session est mémorisée PAR ADRESSE : on y arrive déconnecté) ; il veut que cette adresse ne soit jamais vue, ni de lui ni des clients. Vérifié sur sa capture Vercel (Domains) : `cursus.pro` → redirige vers `www.cursus.pro`, les deux sont connectés au projet « cursus », AUCUN domaine ne redirige vers `*.vercel.app` ; rien dans le code ne renvoie vers cette adresse (pas de `vercel.json`, `start_url` du manifeste = `/`, retours Stripe = `https://cursus.pro`). Cause de la redirection NON trouvée : pistes à départager avec lui — (1) redirection PERMANENTE (301/308) mise en cache par le navigateur à l'époque où un autre réglage existait ; (2) lien d'e-mail Supabase (confirmation, mot de passe) renvoyé vers l'« URL du site » de Supabase si elle vaut encore `cursus-seven.vercel.app` (Authentication › URL Configuration : Site URL = `https://www.cursus.pro`, Redirect URLs = `https://www.cursus.pro/**` et `https://cursus.pro/**`) ; (3) raccourci / appli installée depuis l'ancienne adresse. Ajouté dans `index.html` (script inline AVANT React) : toute arrivée sur `cursus-seven.vercel.app` est renvoyée vers `https://www.cursus.pro` avec MÊME chemin, MÊMES paramètres et MÊME `#` (les jetons de confirmation e-mail y voyagent) ; **anti-boucle** : si on est renvoyé sur cette adresse dans la minute, plus de redirection (`sessionStorage` `cursus-redirection-vercel`) ; ne vise QUE ce nom d'hôte exact (les aperçus de déploiement, autres noms en `vercel.app`, ne sont pas touchés). Vérifié (Chromium, 3 hôtes simulés par interception : les domaines `.app` sont en HSTS, d'où l'interception plutôt qu'un serveur local) : renvoi avec chemin + paramètres + `#` conservés, anti-boucle, aperçu non redirigé ; `vite build`. NON testé : sur le vrai Vercel après déploiement. Limite : ne corrige pas un lien déjà ouvert sur une page chargée avant le déploiement, ni la mise en cache d'un 301 côté navigateur (vider le cache du site).

#### Dictée : « code apostrophe » + codes personnels (26/11/2026, demande de Joseph : « code émoji coeur »)
`codesVocaux.js` : `CODES_COLLES` (apostrophe ’ collée), `nettoyerCodesPerso`, 3e paramètre `perso` de `appliquerCodesVocaux` (`{ dit, texte, colle }`, le plus long d'abord, appliqués APRÈS les codes intégrés). `BoutonDictee` : formulaire « Ajouter un code » + « Mes codes » dans la liste, `localStorage` `cursus-dictee-codes-perso` (par appareil, pas en base). Vérifié : moteur (node) ; `vite build`. NON testé dans le navigateur ; comme pour les autres codes, la façon dont OpenAI transcrit « émoji » n'est pas confirmée.

#### Dictée : parenthèses imbriquées (26/11/2026)
`codesVocaux.js` : formes explicites « code ouvrez / fermez N parenthèses (crochets, guillemets) », N = un…cinq ou chiffres (`repeat`). L'alternance « code parenthèse » reste à un seul niveau. Vérifié : moteur (node, l'exemple de Joseph reproduit exactement) ; NON testé dans le navigateur ni avec la transcription réelle d'OpenAI.

### Bouton « Aide » = page blanche (26/11/2026, retour de Joseph)
Cause (lecture du code) : dans `QuestionRapide.jsx`, `useState(() => estEnCours(noeudId, CLE))` utilisait `noeudId` AVANT sa déclaration (`const noeudId` plus bas, ajoutée le 03/11 avec la reprise des demandes) → « Cannot access 'noeudId' before initialization » à chaque ouverture, donc page blanche (Ctrl+K aussi). Corrigé en déclarant `noeudId` en premier. Ajouté `BarriereErreur.jsx` autour de la Question rapide et du Centre d'aide (`App.jsx`) : un plantage affiche un message + « Fermer » et est journalisé (`BarriereErreur:<nom>`). Même piège à surveiller ailleurs : variable utilisée dans un initialiseur `useState` avant sa déclaration (le build ne le détecte pas). Vérifié : `vite build` SEULEMENT ; NON testé dans le navigateur. Il n'y a toujours pas de barrière d'erreur globale autour de toute l'application.

### Question rapide : recherche web PAR DÉFAUT (26/11/2026, retour de Joseph : « aucune recherche sur le net !!!!! c'est le but de l'aide »)
Joseph a demandé une citation de Jeanne Ayache / Jean Staune via le bouton Aide : le mode par défaut était « De mémoire » (sans web), l'IA a donc répondu qu'elle ne pouvait pas citer — avec raison, mais sans chercher, ce qui doublonnait « Aide-moi à avancer ». Maintenant `avecSources` vaut vrai tant que l'appareil n'a pas mémorisé un autre choix (`QuestionRapide.jsx`) ; libellés « 🌐 Recherche web » / « De mémoire ». Ceux qui avaient déjà choisi « memoire » le gardent (le choix est stocké). Coût plus élevé par question (recherche web). Interprétation de sa phrase à confirmer. Vérifié : `vite build` seulement ; NON testé : qu'une recherche retrouve réellement une citation de ces deux auteurs (non vérifié ; les sources affichées ne sont que des URLs réellement renvoyées par l'outil).

## « 📖 Interroger le livre » : une question à TOUS les chapitres (26/11/2026)
Demande de Joseph : dialogue sur le livre ENTIER (cohérence, relevés exhaustifs avec citations), comme quand il soumet un livre à Claude hors Cursus, sans quitter Cursus ; liaison CursEdit ↔ CursAudit sans manipulation. Cas d'essai réel : « À cœur retrouvé » (Célicia Theys, 1 430 paragraphes, 337 542 caractères ; le .docx reçu en pièce jointe n'est PAS dans le dépôt). Ses trois questions : (1) sortes d'amour avec citations, (2) rapport aux hommes, exhaustif, (3) sources « ésotériques » contre sources médicales (catégories à définir par lui, libellés NEUTRES, jamais « pseudo »). La question 1 a été jouée à la main (relevé de 14 catégories, 139 citations vérifiées, fichier remis) puis codée.
- **Méthode** (même ordre dans le moteur) : passages numérotés (un paragraphe = un passage) → mots à chercher (corrigeables, comptés par mot) → REPÉRAGE GRATUIT (sans IA) → DEVIS → lecture par lots (≈ 14 000 caractères) où l'IA classe chaque passage (catégorie(s), NOMMÉ/DÉDUIT, citation exacte, VOIX) → **vérification par le code** (citation absente mot pour mot = écartée et comptée ; morceaux séparés par […] vérifiés un à un) → synthèse. Réponse tronquée : le lot est coupé en deux et refait ; refus de l'IA (`detecterRefus`) : signalé, passages « non traités », jamais perdus en silence.
- `src/lib/interrogerLivre.js` (moteur PUR ; `blocsDeHtml` injectable pour les tests) ; `src/components/InterrogerLivre.jsx` (panneau qui REMPLACE le Co-pilote dans la colonne, `livreOuvert` dans `CopiloteIA.jsx` ; l'état du Co-pilote est conservé) ; bouton sous « Aide-moi à avancer » / « Guide directif » ; `App.jsx` passe `structureProjet` et `ouvrirPassage` (« voir dans le texte » : ouvre le chapitre, événement `cursus-chercher` écouté par `Editeur.jsx`, qui ouvre Rechercher sur l'extrait ; envoyé deux fois car l'éditeur peut se remonter) ; `RechercheRemplacement.jsx` suit désormais `requeteInitiale` si le panneau est déjà ouvert ; `appelClaude` accepte un modèle optionnel (6e paramètre : petit modèle pour « Proposer des mots »). Relevé gardé en `localStorage` (`cursus-releve-livre-v1:<projetId>`), PAS en base : aucune migration.
- **Mesuré sur ce livre (devis)** : mots amour / aim / amoureu / tendresse / compassion / bienveillan / attachement / présence amoureuse → 226 passages sur 1 430 (≈ 82 000 caractères, 6 lots, ≈ 41 000 tokens estimés = 3,5 analyses). Estimation : 3,5 caractères par token, 11 666 tokens par analyse (mesure du 15/11/2026) ; le coût RÉEL n'est pas mesuré.
- **Enseignements de l'essai à la main** : tester le vocabulaire de l'utilisateur sur le texte AVANT le devis (« affection » et « dépendance » : 0 passage) ; le mot-clé fait du bruit (« aimer » = apprécier, « échange », « client ») : c'est l'IA qui trie ; attribuer la VOIX (préface, citations d'Osho ou de Christiane Singer, témoignage d'un client ne sont pas la voix de l'autrice) ; un passage relève souvent de plusieurs catégories ; la vérification garantit que la citation EXISTE, pas que le classement est juste.
- Vérifié : `node scripts/tester-interroger-livre.mjs` (mini-livre inventé : comptes, devis, citations, pièges de fausse citation / ligne manquante / troncature / refus) ; moteur sur le vrai livre avec une IA SIMULÉE (226 candidats, 6 lots, fausse citation écartée, ligne manquante détectée) ; panneau rendu dans Chromium avec l'IA simulée à 360 et 1 000 px (proposer mots, comptes, catégories, devis, relevé de 14 catégories, « voir dans le texte », aucune erreur JS) ; `vite build`. **NON testé** : une vraie IA (qualité du classement, respect du format, citations), l'app complète avec un vrai compte, « voir dans le texte » dans l'éditeur réel, le coût réel, un livre de plusieurs centaines de chapitres, un chapitre sans texte chargé.
- **Pas fait / suite** : questions 2 et 3 (même moteur : il faut seulement les mots et les catégories ; la 3 demande que Joseph fixe les catégories) ; relevé exhaustif en plusieurs passes sur un très gros volume ; sauvegarde sur le compte ; export Word ; niveau 3 (lecture complète pour les incohérences) ; « carte du livre » ; partage avec CursAudit (aujourd'hui CursAudit garde sa propre copie du manuscrit : `audit_sections.texte_source` ; seul `audits.projet_id` relie un audit à un projet, et sert à renvoyer le rapport vers CursEdit). Piste d'unification : identifiants de passages communs (`nœudId#rang`) et audit lu directement dans les chapitres du projet.

### Interroger le livre : références lisibles (26/11/2026)
Retour de Joseph : les identifiants `C2-31` du relevé ne correspondent à rien dans Word (il cite « page 26 ligne 751 »). Cursus n'a pas de pagination ni de lignes Word : chaque citation affiche maintenant « Titre du chapitre, page ≈ N, § rang » (page ESTIMÉE à 1 800 car./page depuis le début du livre, `passagesDuLivre` → `page`) ; le repère exact reste « voir dans le texte » et la citation (Ctrl+F). Rendre le .docx avec LibreOffice ne reproduit PAS la pagination de Word (167 pages contre 153) : ne pas promettre de numéros de ligne Word. Vérifié : `scripts/tester-interroger-livre.mjs`, `vite build`; NON testé dans le navigateur.

### Interroger le livre : le mot cherché doit être VISIBLE (26/11/2026, retour de Joseph)
Une liste de passages repérés par mot (« Préfac-20 (amour) : Et, malgré cela, de choisir… ») ne montrait pas le mot : l'aperçu commençait au début du paragraphe. Règle : toute ligne montrée pour un terme doit contenir ce terme. `repérer()` ajoute `extrait` (≈ 150 car. CENTRÉS sur le premier mot trouvé, `extraitAutourDuTerme`) et `mot` ; au relevé, si la citation choisie par l'IA ne contient pas le mot cherché, l'item porte `contexte` + `mot` (ligne « mot « amour » dans le passage : … » à l'écran et dans le Markdown). Vérifié : test node du moteur, `vite build` ; NON testé dans le navigateur.

### Mot de passe oublié (28/11/2026)
Cas d'Annie L. (mot de passe perdu : irrécupérable, Supabase ne garde qu'un hash). `src/lib/auth.jsx` : lien « Mot de passe oublié ? » (`resetPasswordForEmail`, `redirectTo` = origine du site, réponse identique que le compte existe ou non) ; `useAuth` expose `recuperation` / `finirRecuperation` (événement `PASSWORD_RECOVERY` OU `#type=recovery` dans l'URL, lu dès l'initialisation) ; `NouveauMotDePasse` (2 champs, 8 car. min, `updateUser`) affiché par `App.jsx` AVANT l'application tant que `recuperation` est vrai (sinon la session de récupération entrerait sans nouveau mot de passe). **À vérifier par Joseph dans Supabase** : Authentication › URL Configuration (Site URL `https://www.cursus.pro`, Redirect URLs `https://cursus.pro/**` et `https://www.cursus.pro/**`) et le gabarit e-mail « Reset password » (lien `{{ .ConfirmationURL }}`, à traduire). Le seuil de 8 caractères est celui de l'écran ; Supabase a son propre minimum (Authentication › Providers › Email). Vérifié : `vite build` SEULEMENT ; NON testé dans le navigateur ni avec un vrai e-mail.

### Recherche : apostrophes et guillemets typographiques (29/11/2026)
Retour de Joseph : « voir dans le texte » (relevé d'Interroger le livre) ouvrait Rechercher avec l'extrait et affichait « Aucun résultat ». Cause probable (lecture du code, non reproduite sur le vrai livre) : le moteur du relevé tolère ’ ‘ ʼ « » espaces insécables et espaces multiples (`normeCitation`), mais la recherche (`plier`, `rechercheTexte.js`) était exacte : « qu'un » ne trouvait pas « qu’un » (Word met des apostrophes courbes). `plier` replie maintenant ’ ‘ ʼ ′ ‛ en `'` et “ ” ‟ ″ en `"` (1 caractère → 1 caractère, donc longueurs et positions intactes), comme la recherche de Word. NON replié : « » (français), espaces insécables (`^s` en dépend), espaces multiples : si un extrait ne se retrouve toujours pas, c'est probablement l'un de ces trois cas. Vérifié : `plier` et `trouver` (node), `vite build` ; NON testé sur le vrai livre.

#### Recherche : espaces souples (29/11/2026, 2e retour de Joseph : « toujours pas » avec « Exprimer par des mots, mes angoisses, mes colères, mes peurs… », chapitre Introduction)
Les apostrophes n'étaient pas (seules) en cause. Hypothèse suivante, plausible pour un texte dicté : l'extrait du relevé est normalisé (`normeCitation` : toute suite d'espaces, d'insécables ou de sauts de ligne devient UNE espace), alors que la recherche d'un chapitre voit un saut de ligne (`\n`, `<br>`) ou un insécable là où la requête a une espace. `trouver` (`rechercheTexte.js`) traite désormais toute suite de blancs de la requête (entre deux mots) comme « une ou plusieurs espaces / insécables / sauts de ligne » du texte (expression régulière, mêmes options casse / accents / mot entier ; les jetons `^` gardent leur sens ; une requête d'un seul mot garde la recherche rapide). Les positions renvoyées restent exactes (le remplacement fonctionne). Vérifié : node (saut de ligne, insécable, double espace, apostrophe courbe), `vite build` ; **NON testé sur le vrai livre** : si « Aucun résultat » persiste, vérifier que le chapitre OUVERT est bien « Introduction » (la portée « Ce chapitre » ne cherche que dans le chapitre ouvert ; « voir dans le texte » l'ouvre après 350 ms et 1,3 s) et chercher un seul mot de l'extrait pour isoler la cause.

#### « Voir dans le texte » fiabilisé (29/11/2026, 3e retour de Joseph : « cela a fonctionné au début, plus après plusieurs essais »)
Défauts réels trouvés à la relecture (cause exacte NON confirmée, pas reproduit sur son livre) : (1) le panneau Rechercher, déjà ouvert, restait sur l'onglet où l'avait laissé l'auteur (« Atteindre », « Tout le livre ») : `porteeInitiale` n'était lue qu'au premier affichage → la nouvelle requête n'était jamais cherchée ; (2) l'événement `cursus-chercher` partait deux fois (350 ms, 1,3 s) SANS savoir pour quel chapitre : si le chapitre n'était pas encore affiché, la recherche tombait sur le chapitre précédent. Corrigé : `Editeur.jsx` reçoit `{ requete, nœudId }` (3 envois : 0,35 / 1,3 / 2,6 s, `ouvrirPassage` dans `App.jsx`), ignore l'envoi tant que `nœudIdVueRef` ≠ `nœudId`, et si l'extrait entier n'est pas trouvé essaie ses 8, 5 puis 3 premiers mots (`occurrencesDansDoc`) ; chaque demande incrémente `demandeRecherche` → `RechercheRemplacement` (prop `demande`) repasse sur « Ce chapitre ». Précédemment : apostrophes courbes et espaces souples (même jour). Vérifié : `vite build` SEULEMENT ; NON testé dans le navigateur ni sur son livre. Si l'échec persiste : lui demander le titre du chapitre OUVERT au moment du clic et si un seul mot de l'extrait se trouve par Ctrl+F.

#### Rechercher : correspondance souple automatique (29/11/2026, 4e retour de Joseph : « c'est Rechercher / remplacer qui ne fonctionne pas », avec le texte de son chapitre collé)
Constat sur SON texte (dicté / saisi à la main) : espace APRÈS l'apostrophe (« n' avais », « qu' il », « j' ai », « d' une »), « …… » / « .... » / « … » mêlés, guillemets droits `"` avec espaces, espaces avant les points de suspension. Un extrait du relevé ou une phrase tapée avec « qu'il » ne se retrouve donc pas tel quel. Vérifié en node sur un extrait de son texte : recherche exacte → 0 résultat, avec « ignorer ponctuation et espaces » → trouvé. Corrigé à deux endroits : (1) `RechercheRemplacement.jsx` — si la recherche exacte ne trouve RIEN dans le chapitre mais qu'en ignorant ponctuation et espaces elle trouve, elle se fait ainsi automatiquement (`autoSouple`), annoncé « ponctuation et espaces ignorés » à côté du compteur ; pas de jetons `^`, pas de filtres de mise en forme, jamais si l'auteur·ice a lui-même coché ces boutons ; « Remplacer » suit les mêmes correspondances ; (2) « voir dans le texte » (`Editeur.jsx`) essaie dans l'ordre : extrait tel quel → ses 8, 5, 3 premiers mots → idem en ignorant ponctuation et espaces (`rechercheSouple` coche alors les deux boutons). Précédemment (même jour) : apostrophes courbes, espaces souples, panneau remis sur « Ce chapitre ». Limites : « Tout le livre » n'a PAS la correspondance automatique (cocher les deux boutons de « Plus >> ») ; ponctuation ET espaces ignorés = « un mot » et « unmot » se confondent. Vérifié : node + `vite build` ; NON testé dans le navigateur.

#### Rechercher : extrait de relevé collé tel quel (29/11/2026, 5e retour de Joseph)
Joseph a collé dans le champ de recherche un extrait de relevé COMPLET : « À ce moment-là il n'y avait que les crises d'alcool, la violence vis-à-vis des autres » […] « j' étais la seule qu' il pouvait insulter » — avec ses « » et son « […] » entre deux morceaux, impossibles à retrouver tels quels dans un paragraphe. (Et « voir dans le texte » coupait l'extrait à 60 caractères : « …la viol ».) `RechercheRemplacement.jsx` essaie maintenant, pour la requête saisie : telle quelle, puis (ordre) son premier morceau avant « […] » débarrassé des « » / guillemets de bord, puis ses 8 et 5 premiers mots ; pour chacun d'abord exact, puis en ignorant ponctuation et espaces. La requête RÉELLEMENT cherchée (`requeteEff`) peut donc différer de ce qui est tapé : annoncé à côté du compteur (« début de l'extrait », « ponctuation et espaces ignorés »). Vérifié dans un VRAI éditeur TipTap (Chromium + bundle esbuild de `rechercheEditeur.js`) avec des paragraphes imitant son texte (espace après l'apostrophe, ’ courbe, `<br>`, tirets absents) : exact 0, souple 1 ; **deux paragraphes séparés = jamais trouvé** (la recherche ne traverse pas deux blocs : limite connue). `vite build` OK ; NON testé dans l'application complète.

#### CAUSE RACINE trouvée (29/11/2026) : l'éditeur ne changeait JAMAIS de chapitre « sur place »
Après cinq correctifs de recherche qui ne réglaient rien (apostrophes, espaces, extraits de relevé…), reproduction dans l'APPLICATION COMPLÈTE (Playwright, Supabase simulé : session `sb-xx-auth-token`, routes `**/rest/v1/**`, quota `quotas_paliers` simulé sinon la fenêtre « Limite mensuelle atteinte » bloque les clics, position `cursus_position` en sessionStorage pour ouvrir un chapitre direct) : `App.jsx` change `nœudActifId` (`ouvrirPassage` de « voir dans le texte », `onOuvrirNoeud={setNœudActifId}` pour « Atteindre → un chapitre » et les résultats de « Tout le livre »), l'état `nœudActifId` changeait bien, MAIS `<Editeur>` n'est pas remonté (pas de `key`) et `useEditor({ content: nœud.texte })` ne lit le texte qu'à la création : **l'éditeur continuait d'afficher l'ancien chapitre**. La recherche tombait donc toujours sur le chapitre ouvert → « Aucun résultat », et « Atteindre un chapitre » « ne menait à rien ». Ces trois accès n'ont donc JAMAIS fonctionné pour un AUTRE chapitre (ils marchaient seulement quand le passage était dans le chapitre déjà ouvert : d'où « ça a fonctionné au début »). La navigation normale marchait parce que passer par la vue « projet » remonte l'éditeur.
- `Editeur.jsx` : effet `idAffiché` (déclaré AVANT les effets qui réinitialisent `dernierEnregistréHtml` / `versionConnue`) : au changement de `nœud.id`, enregistre le chapitre QUITTÉ s'il a du texte non confirmé (+ copie locale), charge le nouveau texte (`setContent(html, false)`), RECRÉE l'état ProseMirror (`EditorState.create` : historique Annuler vidé, pour qu'un Ctrl+Z ne réinjecte jamais le texte d'un autre chapitre), réapplique la recherche en cours (`etatRecherche` → `majRecherche`), remonte le défilement. Le panneau Rechercher reste ouvert (il garde son état, ses `enAttente`).
- Vérifié DANS L'APP COMPLÈTE : « voir dans le texte » vers un autre chapitre, extrait « […] » avec guillemets, panneau resté sur « Atteindre » puis nouveau clic, « Atteindre → un chapitre », « Tout le livre » puis clic sur un résultat ; modification du chapitre 1, saut au chapitre 3 (PATCH du chapitre 1 envoyé avec le texte modifié), Ctrl+Z sans effet sur l'autre chapitre, retour au chapitre 1 par Atteindre (texte modifié retrouvé) ; aucune erreur JS. NON testé : très gros livre, mobile, base réelle.
- Autres défauts corrigés au passage (même session) : (1) boucle « Maximum update depth exceeded » introduite par mon effet `setAuto` (objet neuf à chaque rendu) — la comparaison d'états est maintenant explicite ; (2) « Tout le livre » n'avait aucune correspondance souple : si rien d'exact, il essaie le premier morceau d'un extrait puis « ignorer ponctuation et espaces » (annoncé ; « Tout remplacer dans le livre » désactivé dans ce cas) ; (3) Ctrl+F / Ctrl+G sur un panneau déjà ouvert ne changeaient pas d'onglet (`demande`, `souple` tri-état : `null` = ne pas toucher aux boutons « Ignorer… » de l'auteur·ice) ; (4) « voir dans le texte » préfère le plus LONG candidat retrouvé (exact puis souple), au lieu de se rabattre sur 3 mots.
- **Leçon** : un correctif de recherche « validé » sur le seul moteur ne prouve rien tant que le parcours complet (clic → autre chapitre → éditeur) n'a pas été rejoué dans l'application. Le banc d'essai complet (serveur `vite --port 5199` avec `VITE_SUPABASE_URL=https://xx.supabase.co`, Playwright) est à refaire pour toute navigation entre chapitres.

### Co-pilote : « Analyser seulement les 8 000 premiers caractères » (04/12/2026)
Demande de Joseph (capture : texte de 8 422 car., bouton « Analyser maintenant » grisé). Dans l'encadré orange « trop volumineux » un bouton envoie seulement les ~8 000 premiers caractères (`analyser(onglet, true)`, coupé à une fin de mot ; texte numéroté coupé de même). Le reste du chapitre n'est pas analysé : à relancer sur la partie surlignée. Vérifié : `vite build` seulement ; NON testé dans le navigateur ni avec l'IA.

### Co-pilote : « 📖 Joindre un chapitre du livre » dans le « + » (04/12/2026)
Retour de Joseph : le Co-pilote répondait n'avoir aucun contexte du chapitre 1 (« je ne peux pas deviner… »). Cause = conception : seul le chapitre ouvert, le plan (titres) et, si joint, le précédent (Guide directif) sont envoyés. Ajouté : bouton dans le « + » de `FilDialogue` (tous les fils) → liste des chapitres du corps (`ChapitresContext`, alimenté par `aplatirPlan(structureProjet)`, hors chapitre ouvert) → pièce jointe « texte » (`pieceChapitre`, `piecesJointes.js`, plafond 40 000 car., tronqué et signalé) à CETTE question seulement ; compte dans les 2 textes max. Pas fait : repérage automatique d'un titre cité dans la question. Vérifié : `vite build` + test node de `pieceChapitre` ; NON testé dans le navigateur ni avec l'IA. Le texte des chapitres est celui chargé dans l'arbre (peut manquer si le chapitre n'a pas encore été ouvert : message « pas de texte chargé »).

#### Co-pilote : chapitre cité dans la question = joint automatiquement (04/12/2026)
Suite de « Joindre un chapitre du livre » (option 2 proposée à Joseph : « Fais la 2 aussi »). `chapitresCites(question, chapitres)` (`piecesJointes.js`, PUR, testé en node) : « chapitre 1 » / « chapitre deux » (le titre qui porte ce numéro, sinon le n-ième nœud de type « chapitre »), ou un titre de ≥ 6 caractères en mot entier (accents et casse ignorés) ; 2 chapitres au plus ; le chapitre OUVERT est exclu. `FilDialogue.envoyer` joint ces chapitres avant l'envoi (case « Joindre automatiquement… » dans le « + », `localStorage` `cursus-pj-auto`, activée par défaut). Limites : un titre court ou banal (« Amour ») n'est volontairement pas repéré ; « le chapitre précédent » / « le suivant » ne sont pas compris ; un chapitre sans texte chargé est ignoré en silence. Chaque envoi automatique peut coûter jusqu'à 40 000 caractères : visible dans le fil (pièce jointe), désactivable. Vérifié : node + `vite build` ; NON testé dans le navigateur ni avec l'IA.

### « 📑 Texte de référence » : second volet modifiable avec suivi des modifications (04/12/2026)
Demande de Joseph : voir un AUTRE chapitre (ex. le chapitre 1 où l'on cite Descartes) à côté du chapitre en cours (ex. les 115 lignes sur le doute cartésien), en plus de la colonne du Co-pilote. Précisé : le volet doit être MODIFIABLE « comme un texte Word » — ce qui est supprimé ou ajouté apparaît barré / en rouge et est ENREGISTRÉ comme tel ; **pour être retenue, la modification doit ensuite être refaite dans le chapitre lui-même, ouvert à sa place dans l'éditeur** (le volet ne touche jamais au vrai chapitre).
- `src/components/VolumeReference.jsx` : volet entre l'éditeur et le Co-pilote (bureau seulement ; `App.jsx` : `voletRefOuvert`, grille à 3 colonnes, état gardé en `sessionStorage`). Ouverture / fermeture : ruban Affichage › « Texte de référence » (événement `cursus-volet-reference`) ou ✕. Liste de tous les chapitres du corps sauf celui qui est ouvert ; le choix est mémorisé par projet. Barre : case « Suivi » (désactivé = on modifie la copie sans trace), ◀ ▶ modification précédente / suivante, ✔ Accepter / ✖ Rejeter la modification sous le curseur, Tout accepter / Tout rejeter (confirmation), « Copier la version corrigée » (ajouts gardés, suppressions retirées), compteur d'ajouts / suppressions, état d'enregistrement.
- `src/lib/suiviModifications.js` : marques TipTap `ajout` (rouge souligné) et `suppression` (rouge barré), stockées dans le HTML par `<span data-suivi="ajout|suppression">` ; plugin `appendTransaction` : après chaque frappe, compare l'ancien et le nouveau document (`findDiffStart/End`), reconstruit le document à partir de l'ANCIEN (texte supprimé = marqué, jamais effacé ; texte ajouté = marqué) et remplace le document (un seul pas d'historique : Ctrl+Z défait tout). Règles : supprimer son PROPRE ajout l'efface vraiment ; supprimer du texte déjà barré ne change rien ; Retour arrière laisse le curseur AVANT le texte barré, Suppr APRÈS ; remplacer un passage = ancien barré + nouveau en ajout ; Entrée coupe le paragraphe (nouvelle ligne non marquée) ; **la fusion de deux paragraphes n'est pas suivie (refusée)** ; une simple mise en forme (gras…) n'est pas suivie. PIÈGE corrigé : ne JAMAIS mettre de `style` en ligne (souligné / barré) dans `renderHTML` des marques — quand le navigateur modifie le texte tout seul, ProseMirror relit le DOM et y lit les marques « souligné » et « barré » ; l'aspect vient de la feuille CSS du volet (`span[data-suivi]`).
- Enregistrement : copie locale `localStorage` `cursus-ref-v1:<nœudId>` (1,2 s après la dernière frappe) + table `revisions_reference` (une ligne par compte et chapitre : `html` annoté, `base_html` = chapitre au moment de la copie), `revisionsReferenceAPI` (`api.js`), migration `2026-12-04-revisions-reference.sql` — **à exécuter par Joseph dans l'éditeur SQL de Supabase**. Sans elle le volet marche et affiche « Enregistré sur cet appareil seulement ». À la réouverture la copie la plus récente (appareil / compte) gagne. Si le chapitre a changé depuis la copie (`base_html` ≠ texte actuel) : bandeau « vos annotations portent sur l'ancienne version » + « Repartir du texte actuel » (efface la copie annotée, jamais le chapitre).
- Limites : le volet ne connaît pas les notes de bas de page, tabulations ni sauts de page de l'éditeur principal (absents de la copie) ; pas de numéros de ligne dans le volet ; le Co-pilote ne voyait PAS ce volet automatiquement (corrigé le 04/12/2026, voir plus bas) (utiliser « + » › « Joindre un chapitre du livre », ou citer « chapitre N » dans la question — il reçoit alors le texte ORIGINAL du chapitre, sans les annotations) ; pas de bouton « Remplacer la sélection » dans les réponses du Co-pilote ; pas sur mobile.
- Vérifié : `node scripts/tester-suivi-modifications.mjs` (11 cas du moteur : insertion, suppression, remplacement, effacement de son propre ajout, curseur Retour arrière / Suppr, déjà barré, fusion refusée, suppression sur deux paragraphes, liste, texte final) ; dans l'application complète (Playwright, Supabase simulé, 1280 / 1400 px) : ouverture par le ruban, choix du chapitre, ajout, suppression, remplacement, Entrée, enregistrement local et appel à `revisions_reference`, vrai chapitre jamais écrit, rechargement avec annotations retrouvées, Tout rejeter, suivi désactivé, bandeau « chapitre modifié », Repartir, Accepter, fusion refusée, Suppr ×2, Ctrl+Z ; aucune erreur JS ; `vite build`. NON testé : base réelle (migration non exécutée), téléphone / tablette, collage de plusieurs paragraphes, très long chapitre (le document entier est remplacé à chaque frappe), saisie avec méthode d'entrée (accents composés, dictée du système), glisser-déposer de texte.

### Co-pilote : lecture automatique du volet « Texte de référence » (04/12/2026)
Demande de Joseph : que le Co-pilote relise le tableau annexé plutôt que de devoir chercher/joindre un chapitre. `src/lib/voletReference.js` (pont : le volet déclare `{ id, titre, lire }`, le Co-pilote le lit à l'envoi) ; `texteAnnote(doc)` (`suiviModifications.js`) rend le texte avec `[+ajouté+]` / `[-supprimé-]` ; `pieceReference` (`piecesJointes.js`) en fait une pièce jointe visible dans le fil, expliquée au modèle (copie de travail, vrai chapitre inchangé). Case « Lire le volet… » dans le « + » du fil (`cursus-pj-ref`, cochée par défaut, visible seulement volet ouvert). **Pas gratuit en quota** : les tokens comptent comme une pièce jointe (≤ 40 000 car.) ; seule l'étape manuelle disparaît. Plafond 2 textes respecté. Vérifié : `vite build`, node (`pieceReference` / `blocPiecesJointes`). NON testé : navigateur / app complète, IA réelle.

### Barre / ruban Accueil : visent le volet de référence quand il a le curseur (04/12/2026)
Retour de Joseph : aucun lien entre la mise en forme (barré, gras, surlignage…) et le volet « Texte de référence ». `Editeur.jsx` : `editeurBarre` = éditeur du volet (exposé par `voletReference.js`, champ `editor`) dès qu'il prend le focus, sinon le chapitre (retour quand le chapitre reprend le focus ; cliquer un bouton fait perdre le focus au volet, d'où ce choix). Transmis à `BarreOutils` (barre mobile et Accueil du ruban). Vérifié : app complète (Playwright) — sélection dans le volet + « barré » → appliqué au volet seul, chapitre intact, aucune erreur JS ; `vite build`. NON testé : autres onglets du ruban (Mise en page, Insertion… ciblent toujours le chapitre), palettes de couleur, Annuler/Rétablir dans le volet, mobile.

### Volet de référence À GAUCHE, sous le même ruban (04/12/2026)
Demande de Joseph : volet à gauche du texte, barre de fonctions au-dessus des deux. `App.jsx` ne rend plus le volet dans sa grille : il le passe à `Editeur` en prop `voletReference` (JSX), affiché dans la zone centrale AVANT la zone d'écriture (`flex: 0 0 42%`, bureau, pas en mode focus). Le ruban reste celui de l'éditeur, donc au-dessus des deux ; l'Accueil vise le volet ou le chapitre selon le focus (voir plus haut). Les AUTRES onglets du ruban (actions comme Rechercher, Insertion…) visent toujours le chapitre. Vérifié : app complète à 1500 px (volet x=220, chapitre x=737, ruban au-dessus, aucune erreur JS), `vite build`.

### Outils du ruban qui visent aussi le volet de référence (04/12/2026)
Demande de Joseph : « tous ceux qui ont du sens », pour travailler deux chapitres consécutifs en même temps. Quand le volet a le curseur, visent le VOLET : barre Accueil (mise en forme), Copier tout (texte final, suppressions retirées), Lire à voix haute (sélection, sinon texte final), Statistiques, Profil de lisibilité, Vérifier le fond, Vérifier les faits (`viseVolet()` ffige la cible à l'ouverture ; `edOutil` / `idOutil` dans `Editeur.jsx`, la reprise des résultats est clée sur le chapitre du volet). **Volontairement NON branchés** : Correction rapide et Nettoyage mécanique (modifient beaucoup d'endroits d'un coup : le suivi des modifications les transformerait en un énorme « supprimé + ajouté »), Rechercher / remplacer et Atteindre (l'extension de recherche n'est que dans le chapitre), Saut de page / Image / Note / Styles / règle (le volet n'a pas ces nœuds, et styles et règle sont des réglages de livre). Vérifié : app complète (Statistiques : 19 mots = le volet, pas le chapitre), `vite build`. NON testé : les autres outils sur le volet, Annuler/Rétablir.

### Volet de référence : Retour arrière ajoutait une ligne vide (04/12/2026)
Cause (reproduite en node) : supprimer / fusionner un paragraphe VIDE donnait une tranche « ajoutée » sans texte → `construire` insérait un paragraphe vide, jamais effaçable (et sauvegardé dans la copie annotée). `calculerDocumentSuivi` : une tranche sans inline n'est plus un ajout ; supprimer un paragraphe vide (aucun texte perdu) est accepté tel quel. Test ajouté. NON testé dans l'app complète ; les copies déjà enregistrées avec des lignes vides en trop : les effacer maintenant fonctionne (ou « Repartir du texte actuel »).

### Volet de référence : « ＋ Ajouter un texte » (04/12/2026)
Demande de Joseph (capture du menu du volet) : ajouter un texte avec un titre et le placer dans la liste des chapitres et scènes. Il a choisi la formule la plus simple : formulaire (titre, texte collé, « Placer juste après » dans la liste) → `ajouterTexteAuLivre` (`App.jsx`) crée un nœud du MÊME niveau et du même parent que le nœud choisi (`nœudsAPI.créer`), puis renumérote les frères (`réordonner`) et met la structure locale à jour ; texte brut converti en paragraphes (ligne vide = paragraphe, saut simple = `<br>`). Pas de glisser-déposer. Vérifié : `vite build` SEULEMENT ; NON testé dans le navigateur ni avec la base (création, renumérotation, niveau « partie » à la fin du livre).

### Volet de référence : lignes vides héritées + « Repartir » toujours disponible (04/12/2026)
Retour de Joseph : le chapitre 1 du volet reste « entrecoupé d'espaces » (lignes vides créées par Suppr / Retour arrière avant le correctif du même jour, enregistrées dans la copie annotée). Le bouton « Repartir du texte actuel » n'apparaissait QUE si le chapitre avait changé (`perime`) : impossible de réinitialiser. Ajouté dans la barre du volet : « 🧹 Lignes vides » (supprime les paragraphes vides, hors suivi via `cleSuivi` exporté, garde au moins un paragraphe) et « ↺ Repartir du texte » (permanent, confirmation). Rien trouvé dans le moteur : un fuzz de Retour arrière / Suppr sur 3 documents ne crée plus de paragraphe. La touche « Insère » n'est gérée par aucun code du volet : cause NON confirmée si les lignes vides reviennent. Vérifié : app complète (5 paragraphes → 2 après « Lignes vides »), `vite build` ; « Repartir » non rejoué après ce changement.

### CursAudit : audit créé depuis un livre CursEdit (06/12/2026)
Question de Joseph (« qu'attend-on pour le partage de passages entre CursEdit et CursAudit ? ») → construit : 3e source « Un livre de CursEdit » dans `CursAudit.jsx` + `src/lib/auditDepuisProjet.js` (`construireAuditDepuisNœuds`, mêmes structures que `regrouperParNiveaux` : `unités`, `images` parallèles, `chapitres` → `auditsAPI.créer`, qui reçoit `projetId` = le livre). Choix de conception (validés avec lui) : **COPIE FIGÉE** à la création (les résultats portent sur une version précise du texte ; un lien vivant rendrait citations et analyses fausses sans le montrer) ; seulement la zone « corps » ; un nœud « scène » est rattaché à son chapitre (une partie ou un chapitre = une entrée de `chapitres_detectes`, une entrée sans texte n'est pas gardée) ; un titre interne (h1–h6) est préfixé à l'unité suivante, une image seule est reportée sur l'unité suivante (même logique que le Word) ; texte des notes de bas de page NON transmis ; seules les images http(s) (pas de data:). Les chapitres sont relus en base (`nœudsAPI.listerParProjet`), pas dans l'arbre en mémoire.
- **Mise à jour depuis CursEdit** (bouton dans `ConfirmationChapitres`, `CursAuditDetail.jsx`, visible si `audits.projet_id` ET découpage non confirmé) → `auditsAPI.remplacerContenu(..., { depuisProjet: true, prixTTC, nombrePages })`. « Gratuite pour l'instant » (décision de Joseph) : aucune refacturation ; le prix AFFICHÉ est recalculé, le montant facturé l'est côté serveur au paiement (`creer-session-checkout`, d'après `audit_sections`). Garde-fou : un audit déjà PAYÉ ne peut grandir de plus de 10 % d'unités (sinon : payer un tiers puis remplacer par le livre entier) — compte propriétaire exempté. Le garde-fou existant `chapitres_confirmes` reste : une fois le découpage confirmé (pré-audit payant possible), pas de remplacement. **Si on veut une mise à jour après confirmation**, il faudra décider du sort du pré-audit déjà payé (invalidé = argent perdu pour le client).
- **Ambiguïté connue** : `audits.projet_id` sert AUSSI de lien de retour du rapport vers CursEdit (`lierProjet`). Avant confirmation du découpage seul un audit créé depuis un livre a `projet_id` renseigné (créer() ne le recevait jamais avant), donc le bouton n'apparaît qu'à bon escient ; un marqueur dédié (`source_projet_id`) demanderait une migration — non fait.
- Vérifié : `node scripts/tester-audit-depuis-projet.mjs` (ordre, scènes, titres, images, zones exclues) ; lecteur HTML réel dans Chromium (note, `<br>`, tabulation, image seule, data: écartée, blockquote, liste) ; app complète à 1280 px (Supabase simulé) : sélection du livre (6 unités / 3 chapitres), mise à jour (DELETE + POST des sections + PATCH de l'audit, « 8 unités au lieu de 2 »), refus d'un audit payé qui grandirait ; aucune erreur JS ; `vite build`. **NON testé** : création réelle d'un audit complet depuis un livre (POST `audits` simulé), pipeline serveur sur ce texte, livre de centaines de chapitres, mobile, rendu à 360 px.
- Limites : le diagnostic « segmentation irrégulière » (moyenne < 15 mots par unité) s'applique aussi aux livres CursEdit (dialogues courts : peut bloquer, le propriétaire peut passer outre) ; le texte des notes de bas de page est perdu pour l'audit ; pas de lien vivant ni de resynchronisation après confirmation.
