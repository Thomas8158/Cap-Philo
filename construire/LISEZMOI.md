# Fabriquer et contrôler le site

Les cours, les auteurs, les fiches et les cartes s'écrivent à la main dans `<notion>/`. Le reste est calculé. Après une modification, dans l'ordre :

1. `python3 construire/reperes.py` : donne un repère stable (`id="p-…"`) aux nouveaux paragraphes. Ne jamais changer un repère existant : les notes des élèves, la recherche et la reprise de lecture s'y accrochent.
2. `python3 construire/pages.py` : range les scripts communs de chaque page.
3. `python3 construire/generer.py` : refait `donnees.js` et `entrainement.html` de chaque notion.
4. `python3 construire/croiser.py` : refait la carte des croisements, leurs pages, la section « Notions liées » des cours et les données des exercices.
5. `python3 construire/bac.py` : refait `donnees/textes-bac.js`, les textes de l’atelier d’explication.
6. `python3 construire/reperes_bac.py` : refait `reperes.html` et `donnees/reperes.js`, les 31 repères du programme et leurs exercices, à partir de `reperes-bac.txt` (rien à voir avec `reperes.py`, qui numérote les paragraphes).
7. `python3 construire/suivi.py` : refait `donnees/suivi.js`, ce que « Mon espace » compte pour mesurer les progrès.
8. `python3 construire/index.py` : refait la recherche (`donnees/`) et les définitions des cours (`<notion>/mots.js`).
9. `python3 construire/repertoire.py` : refait `philosophes.html` et une page par auteur dans `philosophes/`.
10. `python3 construire/visuelles.py` : refait les fiches visuelles (`fiches/<notion>.pdf`, leur aperçu, et leur place dans `<notion>/fiche.html`) à partir de `visuelles.txt`. Seulement si ce fichier, `visuelles.css` ou une icône de l’accueil a changé : `python3 construire/visuelles.py verite` pour une seule notion. Demande Playwright et Pillow.
11. `python3 construire/verifier.py` : liens, repères, fraîcheur des données, et texte de cours perdu par rapport à `origin/main`.
12. `node construire/essais.js` : ouvre toutes les pages en trois largeurs et rejoue les gestes d'un élève (demande Playwright).

Fichiers écrits à la main : `questions/` (exercices), `glossaire.txt` (définitions absentes des fiches), `philosophes.txt` (noms et autres écritures), `repertoire.txt` (qui est l’auteur, le fil de sa pensée, ce qu’il ne faut pas confondre), `themes.txt` (mots qui mènent à une notion), `croisements.txt` (liens entre notions, une problématique et un plan), `plans.txt` (plans détaillés et autres sujets), `sujets-bac.txt` (sujets tombés au bac, avec leur source), `sujets.txt` (exercice de repérage), `memoriser.txt` (mots cachés du texte à trous et copies à corriger), `reperes-bac.txt` (repères du programme et leurs exercices), `textes-bac.txt` (textes à expliquer et leur correction) et `visuelles.txt` (fiches visuelles). Une fiche visuelle tient sur une page : `visuelles.py` s’arrête si elle déborde. Ses polices (`polices/`) sont libres, licence OFL.

« Mon espace » (`mon-espace.html`) lit ce que les exercices gardent dans le navigateur. Un nouvel exercice qui garde un résultat doit être ajouté à `espace.js` (compétence) et à `espace-sauvegarde.js` (ce qu’un fichier de sauvegarde a le droit de contenir), sinon il ne sera ni compté ni restauré.

La révision espacée : `memoire.js` décide quand une carte revient, `cartes.js` fabrique les cartes et les questions de quiz, `reviser.html` réunit les 17 notions. Le numéro d’une carte (`q0`, `c-platon`) ne change jamais de sens : les résultats des élèves y sont attachés. Une question ajoutée dans un cours va donc après les autres. La date de l’épreuve est dans `memoire.js` (`EPREUVE`) : la changer à chaque session.

Une œuvre étudiée a son dossier (`machiavel/` pour *Le Prince*) : `cours.html`, `carte.html` et `mots.js`, tous écrits à la main. Elle n'a jamais de `fiche.html`, sinon `extraire.py` la prendrait pour une notion. Son nom est dans `OEUVRES`, à deux endroits : `extraire.py` et `site.js`. La page porte `data-garde="etat/machiavel"` : les notes et la place de lecture sont rangées dans la notion État, sous le nom `machiavel`. Les règles de la base de données (`firestore.rules`) n'acceptent que les 17 notions, et cela évite de les changer. `oeuvre.css` et `oeuvre.js` contiennent le questionnaire et les vidéos à regarder sur place. Le lecteur (youtube-nocookie.com) n'est chargé qu'au clic, et seulement en ligne. Le cours des notions où l'auteur a une fiche annonce l'œuvre (`croiser.py`), et la recherche la connaît (`index.py`).

Les pages de méthode (`bac.html`, `dissertation.html`, `explication.html` et les deux `…-exemple.html`) s’écrivent à la main. L’introduction, le paragraphe et la conclusion « excellents » de `dissertation.html` et de `explication.html` sont repris de l’exemple entier : corriger les deux. Les ateliers (`atelier-*.html`) s’appuient sur `exercices.js`, partagé avec `croiser-exercices.js`. Avant chaque session, vérifier dans `bac.html` la date, le coefficient et la note de service.

## Le style

`style.css` contient ce qui vaut partout : les couleurs, la taille des titres (`--titre`), la largeur des pages (`--page`) et leurs marges (`--bord`, `--haut`). Une nouvelle page reprend ces variables au lieu de fixer ses propres mesures. `notion.css` ajoute l’en-tête et les cours, les autres feuilles une famille de pages chacune.

Les couleurs ont un sens et ne servent pas de décor : jaune l’idée, bleu la citation ou la référence, vert l’exemple, rose le problème ou l’objection. Le cours souligne au marqueur ocre, en bas du mot ; l’élève surligne le mot entier.

`site.js` pose sur chaque page le menu des notions, le lien « Aller au contenu » et la barre « Sommaire » des téléphones. `theme.js` pose l’icône (`images/icone.svg`, et `icone-180.png` pour l’écran d’accueil d’un téléphone).
