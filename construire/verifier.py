"""Contrôle à lancer avant chaque publication : python3 construire/verifier.py [version de référence]

- aucun lien interne cassé, aucun repère en double ou manquant ;
- aucun texte disparu par rapport à la version en ligne (origin/main par défaut) ;
- les fichiers fabriqués sont à jour.
Sort avec une erreur au premier contrôle qui échoue.
"""
import re
import subprocess
import sys
from collections import Counter
from bs4 import BeautifulSoup
from extraire import RACINE, NOTIONS, OEUVRES
import bac
import croiser
import index
import pages
import repertoire
import reperes
import reperes_bac
import suivi

REFERENCE = sys.argv[1] if len(sys.argv) > 1 else 'origin/main'
erreurs = []
fichiers = sorted(p for p in RACINE.rglob('*.html') if 'construire' not in p.parts)
soupes = {p: BeautifulSoup(p.read_text('utf8'), 'html.parser') for p in fichiers}
ids = {p: Counter(e['id'] for e in s.select('[id]')) for p, s in soupes.items()}
EXERCICES = set(re.findall(r"^    \['([a-z-]+)', '", (RACINE / 'jeux.js').read_text('utf8'), re.M))
TEXTES = {x['id'] for x in bac.lire()}
SUJETS = {f"{f['id']}/{i}" for f in croiser.lire() for i, _ in enumerate(f['sujets'], 1)}

def existe(base, lien, ou):
    adresse, _, ancre = lien.partition('#')
    adresse = adresse.split('?')[0]
    cible = (base.parent / adresse).resolve() if adresse else base
    if not cible.exists():
        erreurs.append(f'lien cassé dans {ou} : {lien}')
    elif ancre and cible.suffix == '.html':
        if cible.name == 'entrainement.html':
            if re.sub(r'-\d$', '', ancre) not in EXERCICES:
                erreurs.append(f'exercice inconnu dans {ou} : {lien}')
        elif cible.name == 'croiser-exercices.html':  # un exercice ou un croisement, choisi par la page elle-même
            if not (RACINE / 'croisements' / f'{ancre}.html').exists():
                erreurs.append(f'croisement inconnu dans {ou} : {lien}')
        elif cible.name == 'reviser.html':
            if ancre not in ('aujourdhui', 'quiz'):
                erreurs.append(f'vue inconnue dans {ou} : {lien}')
        elif cible.name == 'mon-espace.html':  # quatre vues, dessinées par espace.js
            if ancre not in ('progres', 'notes', 'textes', 'sauvegarde'):
                erreurs.append(f'vue inconnue dans {ou} : {lien}')
        elif cible.name == 'atelier-explication.html':
            if ancre not in TEXTES:
                erreurs.append(f'texte inconnu dans {ou} : {lien}')
        elif cible.name == 'atelier-dissertation.html':  # une notion, ou le plan d'un croisement
            if ancre not in NOTIONS and ancre not in SUJETS:
                erreurs.append(f'sujet inconnu dans {ou} : {lien}')
        elif ancre not in ids[cible] and not (cible.name == 'croiser.html' and ancre in NOTIONS):
            erreurs.append(f'passage introuvable dans {ou} : {lien}')

# 1. Liens et repères des pages
n_liens = 0
for p, s in soupes.items():
    nom = str(p.relative_to(RACINE))
    erreurs += [f'repère en double dans {nom} : {i}' for i, k in ids[p].items() if k > 1]
    for e in s.select('a[href], link[href], script[src], img[src]'):
        lien = e.get('href') or e.get('src')
        if not re.match(r'(https?|mailto|tel):', lien):
            n_liens += 1; existe(p, lien, nom)
for n in NOTIONS:
    for page in reperes.PAGES:
        manque = reperes.numeroter((RACINE / n / f'{page}.html').read_text('utf8'))[1]
        if manque:
            erreurs.append(f'{n}/{page}.html : {manque} passages sans repère (lancer reperes.py)')
    for page in ('cours', 'cours-allege', 'auteurs', 'fiche', 'carte'):
        source = (RACINE / n / f'{page}.html').read_text('utf8')
        if pages.ranger(source, pages.scripts(n, page)) != source:
            erreurs.append(f'{n}/{page}.html : fichiers communs à revoir (lancer pages.py)')

for o in OEUVRES:
    manque = reperes.numeroter((RACINE / o / 'cours.html').read_text('utf8'))[1]
    if manque:
        erreurs.append(f'{o}/cours.html : {manque} passages sans repère (lancer reperes.py)')
    for page in ('cours', 'carte'):
        source = (RACINE / o / f'{page}.html').read_text('utf8')
        if pages.ranger(source, pages.scripts(o, page)) != source:
            erreurs.append(f'{o}/{page}.html : fichiers communs à revoir (lancer pages.py)')
    # mots.js s'écrit à la main : il doit définir exactement les mots annoncés dans chaque chapitre.
    ecrits = (RACINE / o / 'mots.js').read_text('utf8')
    for c in soupes[RACINE / o / 'cours.html'].select('article.chapitre'):
        bloc = re.search(rf"^  {c['id']}: \[\n(.*?)^  \],", ecrits, re.S | re.M)
        definis = {index.cle(m) for m in re.findall(r"^    \['([^']+)'", bloc[1], re.M)} if bloc else set()
        annonces = {index.cle(m) for m in index.mots_du_chapitre(c, 'etat')}
        if definis != annonces:
            erreurs.append(f"{o}/mots.js, {c['id']} : {sorted(definis ^ annonces)}")

# 2. Liens des données de recherche
d = index.fabriquer()
def parcourir(x, i=None):
    global n_liens
    if isinstance(x, (list, tuple)):
        for y in x: parcourir(y)
        for a, b in zip(x, x[1:]):  # [numéro de la notion, page#passage]
            if isinstance(a, int) and isinstance(b, str) and '.html' in b:
                n_liens += 1; existe(RACINE / NOTIONS[a] / 'cours.html', b, 'donnees/index.js')
    elif isinstance(x, dict):
        for y in x.values(): parcourir(y)
parcourir(d['index'])
for a in d['index']['auteurs']:
    for i, ancre, _ in a[3]:
        existe(RACINE / NOTIONS[i] / 'cours.html', f'auteurs.html#{ancre}', 'donnees/index.js')
for o in d['index']['etudes']:
    for *_, ancre in [*o['mots'], *o['citations'], *o['plans'], *o['videos'], *[(f'ch{c[0]}',) for c in o['chapitres']]]:
        n_liens += 1; existe(RACINE / o['id'] / 'cours.html', f'cours.html#{ancre}', 'donnees/index.js')
for n, liste in d['textes'].items():
    for repere, _, _ in liste:
        existe(RACINE / n / 'cours.html', f'cours.html#{repere}', 'donnees/textes.js')
erreurs += [f'mot sans définition : {x}' for x in d['manquants']]

# 3. Fichiers fabriqués à jour
import json
def contenu(chemin):
    s = chemin.read_text('utf8'); return json.loads(s[s.index('= ') + 2:s.rindex(';')])
pareil = lambda a, b: json.loads(json.dumps(a, ensure_ascii=False)) == b
if not pareil(d['index'], contenu(RACINE / 'donnees' / 'index.js')) or not pareil(d['textes'], contenu(RACINE / 'donnees' / 'textes.js')) \
        or any(not pareil(d['mots'][n], contenu(RACINE / n / 'mots.js')) for n in NOTIONS):
    erreurs.append('les données de recherche ne sont plus à jour (lancer index.py)')

for chemin, attendu in croiser.fabriquer().items():
    if not chemin.exists() or chemin.read_text('utf8') != attendu:
        erreurs.append(f'{chemin.relative_to(RACINE)} n’est plus à jour (lancer croiser.py)')
for chemin, attendu in repertoire.fabriquer().items():
    if not chemin.exists() or chemin.read_text('utf8') != attendu:
        erreurs.append(f'{chemin.relative_to(RACINE)} n’est plus à jour (lancer repertoire.py)')
for chemin, attendu in bac.fabriquer().items():
    if not chemin.exists() or chemin.read_text('utf8') != attendu:
        erreurs.append(f'{chemin.relative_to(RACINE)} n’est plus à jour (lancer bac.py)')
for chemin, attendu in reperes_bac.fabriquer().items():
    if not chemin.exists() or chemin.read_text('utf8') != attendu:
        erreurs.append(f'{chemin.relative_to(RACINE)} n’est plus à jour (lancer reperes_bac.py)')
for chemin, attendu in suivi.fabriquer().items():
    if not chemin.exists() or chemin.read_text('utf8') != attendu:
        erreurs.append(f'{chemin.relative_to(RACINE)} n’est plus à jour (lancer suivi.py)')
for n, x in contenu(suivi.SORTIE)['notions'].items():
    for _, lien in x['cartes'].values():
        n_liens += 1; existe(RACINE / n / 'cours.html', lien, 'donnees/suivi.js')
for x in bac.lire():
    n_liens += 1; existe(RACINE / 'atelier-explication.html', x['cours'], 'construire/textes-bac.txt')
    existe(RACINE / 'atelier-explication.html', f"philosophes/{x['philosophe']}.html", 'construire/textes-bac.txt')
for f in croiser.donnees(croiser.lire())['croisements']:
    for _, _, lien in f['auteurs']:
        n_liens += 1; existe(RACINE / 'croiser-exercices.html', lien, 'donnees/croisements.js')

# 4. Rien n'a disparu depuis la version en ligne
def textes(source):
    s = BeautifulSoup(source, 'html.parser')
    return Counter(re.sub(r'\s+', ' ', e.get_text()).strip() for e in s.select('main p, main li, main dd, main dt, main h1, main h2, main h3, main h4, main h5, main td, main th, main summary, main blockquote') )
perdus = []
for chemin in subprocess.run(['git', 'ls-tree', '-r', '--name-only', REFERENCE], cwd=RACINE, capture_output=True, text=True, check=True).stdout.splitlines():
    if not re.match(r'[a-z]+/(cours|cours-allege|auteurs|fiche|carte)\.html$', chemin):
        continue
    avant = subprocess.run(['git', 'show', f'{REFERENCE}:{chemin}'], cwd=RACINE, capture_output=True, text=True, check=True).stdout
    apres = RACINE / chemin
    if not apres.exists():
        erreurs.append(f'page disparue : {chemin}'); continue
    manque = textes(avant) - textes(apres.read_text('utf8'))
    perdus += [f'texte modifié ou disparu dans {chemin} : {x[:110]}' for x in manque if x]

print(f'{len(fichiers)} pages, {n_liens} liens, {sum(sum(c.values()) for c in ids.values())} repères contrôlés')
for x in erreurs[:40]: print('ERREUR ', x)
if perdus:
    print(f'\n{len(perdus)} textes ont changé depuis {REFERENCE}. À relire : est-ce voulu ?')
    for x in perdus[:40]: print('   ', x)
else:
    print(f'Aucun texte des pages de notions n’a changé depuis {REFERENCE}.')
sys.exit(bool(erreurs))
