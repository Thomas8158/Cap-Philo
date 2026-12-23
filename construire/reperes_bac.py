"""Fabrique reperes.html (les 31 repères du programme) et donnees/reperes.js (leurs exercices), à partir de construire/reperes-bac.txt.

À ne pas confondre avec reperes.py, qui numérote les paragraphes des cours. Relancer après toute modification : python3 construire/reperes_bac.py
"""
import html
import json
import re
from unicodedata import normalize
from extraire import RACINE, NOTIONS
from croiser import joli, nom, PHILOSOPHES

SOURCE = RACINE / 'construire' / 'reperes-bac.txt'
NOMBRE = 31  # la liste du programme

def lire():
    """[[famille, introduction, [repère…]]…]"""
    familles, x = [], None
    for l in SOURCE.read_text('utf8').splitlines():
        if not l.strip() or l[0] == '#':
            continue
        if l.startswith('== '):
            titre, notions = l[3:].split(' | ')
            x = {'id': re.sub(r'[^a-z]+', '-', normalize('NFD', titre).encode('ascii', 'ignore').decode().lower()), 'titre': titre, 'noms': titre.split(' / '), 'notions': notions.split(), 'definitions': [], 'phrases': []}
            x['noms'] = [n[0].upper() + n[1:] for n in x['noms']]
            assert set(x['notions']) <= set(NOTIONS), l
            familles[-1][2].append(x)
        elif l.startswith('= '):
            familles.append([*l[2:].split(' | '), []])
        elif l.startswith('? '):
            phrase, reste = l[2:].split(' => ')
            terme, pourquoi = reste.split(' | ')
            x['phrases'].append([phrase, x['noms'].index(terme), pourquoi])
        elif l.split(' = ')[0] in x['noms']:
            x['definitions'].append(l.split(' = ', 1))
        else:
            cle, valeur = re.match(r'(difference|exemple|piege|sujet|auteur): (.+)', l).groups()
            x[cle] = valeur.split(' | ') if cle in ('sujet', 'auteur') else valeur
    tous = [x for *_, liste in familles for x in liste]
    assert len(tous) == NOMBRE == len({x['id'] for x in tous}), len(tous)
    for x in tous:
        assert [a for a, _ in x['definitions']] == x['noms'], x['id']
        assert len(x['phrases']) == max(3, len(x['noms'])) and {k for _, k, _ in x['phrases']} == set(range(len(x['noms']))), (x['id'], 'phrases')
        assert all(len(x[k]) == 2 for k in ('sujet', 'auteur')) and x['auteur'][0] in PHILOSOPHES and all(k in x for k in ('difference', 'exemple', 'piege')), x['id']
    return familles

def tous():
    return [x for *_, liste in lire() for x in liste]

def article(x):
    sujet, aide = x['sujet']
    auteur, idee = x['auteur']
    definitions = ''.join(f'<dt>{joli(a)}</dt><dd>{joli(b)}</dd>' for a, b in x['definitions'])
    notions = ', '.join(f'<a href="{n}/cours.html">{joli(nom(n))}</a>' for n in x['notions'])
    return f'''<article class="distinguer" id="{x['id']}">
<h3>{joli(x['titre'])}</h3>
<dl class="distinctions">{definitions}</dl>
<p class="r-idee"><strong>Pour ne pas confondre.</strong> {joli(x['difference'])}</p>
<p class="r-exemple"><strong>Exemple.</strong> {joli(x['exemple'])}</p>
<p class="r-piege"><strong>Le piège.</strong> {joli(x['piege'])}</p>
<p class="r-copie"><strong>Dans une copie.</strong> <em>{joli(sujet)}</em> {joli(aide)}</p>
<p class="r-auteur"><strong>Chez <a href="philosophes/{auteur}.html">{joli(PHILOSOPHES[auteur][0])}</a>.</strong> {joli(idee)}</p>
<p class="aide">Utile surtout pour : {notions}</p>
</article>'''

def page():
    familles = lire()
    ancre = lambda k: f'famille-{k}'
    sommaire = '\n'.join(f'  <a href="#{ancre(k)}">{joli(titre)}</a>\n' + '\n'.join(f'  <a class="sous" href="#{x["id"]}">{joli(x["titre"])}</a>' for x in liste) for k, (titre, _, liste) in enumerate(familles, 1))
    corps = '\n\n'.join(f'<section id="{ancre(k)}">\n<h2>{joli(titre)}</h2>\n<p>{joli(intro)}</p>\n' + '\n'.join(map(article, liste)) + '\n</section>' for k, (titre, intro, liste) in enumerate(familles, 1))
    return f'''<!DOCTYPE html>
<!-- Fabriqué par construire/reperes_bac.py : ne pas modifier à la main. -->
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Les {NOMBRE} repères du programme – Bac Philo</title>
<meta name="description" content="Les {NOMBRE} repères du programme de philosophie : définitions, différence, exemple, piège, usage dans une copie et exercice pour chacun.">
<script src="theme.js"></script>
<script src="compte.js" defer></script>
<script src="site.js" defer></script>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="notion.css">
<link rel="stylesheet" href="jeux.css">
<link rel="stylesheet" href="croiser.css">
<link rel="stylesheet" href="bac.css">
<script src="donnees/reperes.js" defer></script>
<script src="exercices.js" defer></script>
<script src="reperes.js" defer></script>
</head>
<body class="notion">
<header class="entete">
  <a class="retour" href="index.html">Bac Philo</a>
  <nav aria-label="Réussir le bac">
    <a href="bac.html">L’épreuve</a>
    <a href="dissertation.html">Dissertation</a>
    <a href="explication.html">Explication</a>
    <a href="reperes.html" aria-current="page">Repères</a>
  </nav>
  <button id="theme" type="button" aria-pressed="false">Mode sombre</button>
</header>

<div class="page-cours">
<nav class="sommaire" aria-label="Sommaire">
  <a href="#a-quoi">À quoi ils servent</a>
{sommaire}
  <a href="#sources">Sources</a>
</nav>

<main class="cours methode page-reperes">
<h1>Les {NOMBRE} repères</h1>
<p class="chapeau">Des mots que l’on confond, et que la philosophie distingue. Les connaître t’aide à comprendre un sujet, à construire un plan et à expliquer un texte.</p>

<section id="a-quoi">
<h2>À quoi ils servent</h2>
<p>Le programme demande de connaître ces {NOMBRE} distinctions, quelle que soit la notion étudiée. Aucun sujet ne te demandera de les réciter. Elles servent à poser un problème : dès qu’un mot du sujet a deux sens, un repère peut t’aider à les séparer.</p>
<p>N’apprends pas la liste par cœur. Pour chaque repère, retiens la différence et un exemple que tu as trouvé toi-même.</p>
<div id="melange"></div>
</section>

{corps}

<section id="sources">
<h2>Sources</h2>
<ul class="sources">
<li>La liste des repères est celle du <a href="https://eduscol.education.fr/document/24049/download" target="_blank" rel="noopener">programme de philosophie de la voie générale</a>, publié au Bulletin officiel spécial n° 8 du 25 juillet 2019. Le programme les donne par ordre alphabétique et sans définition.</li>
<li>Le classement en quatre familles, les définitions, les exemples et les exercices sont écrits pour ce site. Les idées des auteurs sont reformulées : pour les citations exactes, ouvre la page de chaque philosophe.</li>
</ul>
</section>
</main>
</div>
</body>
</html>
'''

def fabriquer():
    brut = lambda v: html.unescape(joli(v))
    donnees = [[x['id'], brut(x['titre']), x['notions'][0], [brut(n) for n in x['noms']], [[brut(p), k, brut(q)] for p, k, q in x['phrases']]] for x in tous()]
    texte = json.dumps(donnees, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return {RACINE / 'reperes.html': page(), RACINE / 'donnees' / 'reperes.js': f'// Fabriqué par construire/reperes_bac.py : ne pas modifier à la main.\nwindow.REPERES = {texte};\n'}

if __name__ == '__main__':
    for chemin, texte in fabriquer().items():
        chemin.write_text(texte, 'utf8')
    print(len(tous()), 'repères')
