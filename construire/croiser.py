"""Fabrique tout ce qui croise deux notions, à partir de croisements.txt et de sujets.txt : python3 construire/croiser.py

- croisements/<a>-<b>.html : une page par croisement ;
- croiser.html : la carte des 17 notions et la liste des croisements ;
- la section « Notions liées » de chaque cours, entre deux marques ;
- donnees/croisements.js : les données des exercices.
"""
import html
import json
import math
import re
from extraire import RACINE, NOTIONS, page, t

DOSSIER = RACINE / 'croisements'
NOMS = {n: t(page(n, 'fiche').h1).replace('\u00a0', ' ') for n in NOTIONS}
FAMILLES = [
    ('brique', 'Agir et vivre ensemble', ['liberte', 'devoir', 'justice', 'etat', 'bonheur']),
    ('ciel', 'Connaître et croire', ['raison', 'verite', 'science', 'religion']),
    ('lilas', 'Être conscient, parler, durer', ['conscience', 'inconscient', 'langage', 'temps']),
    ('sauge', 'Transformer et créer', ['nature', 'technique', 'travail', 'art']),
]
TEINTE = {n: teinte for teinte, _, membres in FAMILLES for n in membres}
assert sorted(TEINTE) == NOTIONS
PHILOSOPHES = {}
for l in (RACINE / 'construire' / 'philosophes.txt').read_text('utf8').splitlines():
    if l and l[0] != '#':
        i, nom, autres = l.split('|'); PHILOSOPHES[i] = (nom, autres)
FAMILIERS = {'platon': r'Platon|Socrate|Calliclès|Thrasymaque|Gygès', 'sophocle': 'Antigone|Sophocle', 'laboetie': 'La Boétie', 'levi-strauss': 'Lévi-Strauss'}

def nom(n, minuscule=False):
    x = NOMS[n]
    return x[0].lower() + x[1:] if minuscule else x
def court(n):
    x = re.sub(r'^(La |Le |L’)', '', NOMS[n])
    return x[0].upper() + x[1:]
def joli(x):
    """Échappe le texte et rend insécables les espaces de la ponctuation française."""
    x = re.sub(r' ([?!:;»])', '\u00a0\\1', x)
    return html.escape(re.sub(r'« ', '«\u00a0', x), quote=False)
def lignes(fichier):
    return [l for l in (RACINE / 'construire' / fichier).read_text('utf8').splitlines() if l.strip() and l[0] != '#']

COURS = {n: page(n, 'cours') for n in NOTIONS}
def fiche_auteur(a, preferees):
    """La fiche de cet auteur, de préférence dans l'une des deux notions."""
    for n in [*preferees, *NOTIONS]:
        for art in AUTEURS[n]:
            if art == a or (a == 'laboetie' and art == 'boetie'):
                return f'{n}/auteurs.html#{art}'
    raise ValueError(f'aucune fiche pour {a}')
AUTEURS = {n: [x['id'] for x in page(n, 'auteurs').select('article.auteur')] for n in NOTIONS}

def passage(cible, auteur):
    """Un passage de cours : on vérifie qu'il existe et qu'il parle bien de cet auteur."""
    n, ancre = cible.split('#')
    h = COURS[n].find(id=ancre)
    assert h is not None and h.name == 'h4', f'passage inconnu : {cible}'
    texte = [t(h)]
    for x in h.find_next_siblings():
        if x.name == 'h4':
            break
        texte.append(t(x))
    motif = FAMILIERS.get(auteur, PHILOSOPHES[auteur][0].split()[-1])
    assert re.search(motif, ' '.join(texte)), f'{cible} ne parle pas de {auteur}'
    chapitre = h.find_parent('article', class_='chapitre')
    return {'lien': f'{n}/cours.html#{ancre}', 'notion': n, 'chapitre': int(chapitre['id'][2:]), 'titre': t(h).replace('\u00a0', ' ')}

def lire():
    fiches, f = [], None
    for l in lignes('croisements.txt'):
        if l.startswith('== '):
            a, b = l[3:].split()
            assert a in NOTIONS and b in NOTIONS and all({x['a'], x['b']} != {a, b} for x in fiches), l
            f = {'id': f'{a}-{b}', 'a': a, 'b': b, 'auteurs': [], 'faux': [], 'plan': []}
            fiches.append(f); continue
        signe, texte = l.split(' ', 1)
        champ = {'?': 'question', '=': 'lien', '>': 'ab', '<': 'ba', '!': 'difference', 'S': 'sujet', 'P': 'probleme', 'O': 'ordre', 'E': 'exemple', 'T': 'piege'}.get(signe)
        if champ:
            assert champ not in f, l
            f[champ] = texte
        elif signe == '@':
            a, idee, passages = texte.split(' | ')
            f['auteurs'].append({'id': a, 'nom': PHILOSOPHES[a][0], 'idee': idee, 'fiche': fiche_auteur(a, [f['a'], f['b']]), 'passages': [passage(p, a) for p in passages.split(', ')]})
        elif signe == 'X':
            f['faux'].append(texte.split(' => '))
        else:
            these, appui = texte.split(' | ')
            a, argument = appui.split(' : ', 1)
            assert int(signe) == len(f['plan']) + 1 and a in [x['id'] for x in f['auteurs']], l
            f['plan'].append({'these': these, 'auteur': PHILOSOPHES[a][0], 'argument': argument})
    for f in fiches:
        assert len(f['plan']) == 3 and len(f['faux']) == 2 and len(f['auteurs']) >= 3 and len(f) == 16, f['id']
        assert f['sujet'].endswith('?') and f['probleme'].endswith('?') and f['question'].endswith('?'), f['id']
        f['famille'] = TEINTE[f['a']] == TEINTE[f['b']]
    return fiches

def lire_sujets():
    sortie = []
    for l in lignes('sujets.txt'):
        sujet, notions, aides, pourquoi = l.split(' | ')
        notions, aides = notions.split(), aides.split()
        assert set(notions + aides) <= set(NOTIONS) and not set(notions) & set(aides), l
        sortie.append([sujet, notions, aides, pourquoi])
    return sortie

def titre(f):
    return f"{nom(f['a'])} et {nom(f['b'], True)}"
def ordonner(fiches):
    """Dans l'ordre des familles, puis de la seconde notion."""
    rang = [n for _, _, m in FAMILLES for n in m].index
    return sorted(fiches, key=lambda f: sorted((rang(f['a']), rang(f['b']))))

TETE = '''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titre} – Bac Philo</title>
<meta name="description" content="{description}">
<script src="{r}theme.js"></script>
<script src="{r}compte.js" defer></script>
<script src="{r}site.js" defer></script>
<link rel="stylesheet" href="{r}style.css">
<link rel="stylesheet" href="{r}notion.css">
{styles}</head>
<body class="notion">
<!-- Fabriqué par construire/croiser.py : ne pas modifier à la main. -->
<header class="entete">
  <a class="retour" href="{r}index.html">Bac Philo</a>
  <nav aria-label="Croiser les notions">
    <a href="{r}croiser.html"{ici_carte}>Croiser les notions</a>
    <a href="{r}croiser-exercices.html"{ici_exercices}>S’exercer</a>
  </nav>
  <button id="theme" type="button" aria-pressed="false">Mode sombre</button>
</header>
'''
def tete(titre, description, r='', styles=(), ici=''):
    return TETE.format(titre=joli(titre), description=html.escape(description), r=r, styles=''.join(f'<link rel="stylesheet" href="{r}{s}">\n' if s.endswith('css') else f'<script src="{r}{s}" defer></script>\n' for s in styles),
        ici_carte=' aria-current="page"' if ici == 'carte' else '', ici_exercices=' aria-current="page"' if ici == 'exercices' else '')

def page_croisement(f, fiches):
    a, b, A, B = nom(f['a'], True), nom(f['b'], True), nom(f['a']), nom(f['b'])
    s = [tete(titre(f), f"{f['question']} Lien, auteurs, problématique et plan pour croiser {a} et {b} au bac de philosophie.", '../', ['croiser.css'])]
    s.append(f'''<main class="cours croisement">
<header>
  <p class="fil-croisement"><a href="../croiser.html">Croiser les notions</a></p>
  <h1>{joli(titre(f))}</h1>
  <p class="chapeau">{joli(f['question'])}</p>
</header>
<section id="lien">
  <h2>Pourquoi elles se rencontrent</h2>
  <p>{joli(f['lien'])}</p>
  <div class="regards">
    <div class="fam-{TEINTE[f['a']]}"><h3>Ce que {a} éclaire dans {b}</h3><p>{joli(f['ab'])}</p></div>
    <div class="fam-{TEINTE[f['b']]}"><h3>Ce que {b} éclaire dans {a}</h3><p>{joli(f['ba'])}</p></div>
  </div>
  <p class="definition"><strong>À ne pas confondre.</strong> {joli(f['difference'])}</p>
</section>
<section id="auteurs">
  <h2>Les auteurs qui aident</h2>
  <ul class="appuis">''')
    for x in f['auteurs']:
        lieux = ''.join(f'<li><a href="../{p["lien"]}">{joli(nom(p["notion"]))}, chapitre {p["chapitre"]} : {joli(p["titre"])}</a></li>' for p in x['passages'])
        s.append(f'''    <li id="{x['id']}"><h3><a href="../{x['fiche']}">{joli(x['nom'])}</a></h3><p>{joli(x['idee'])}</p><ul class="lieux">{lieux}</ul></li>''')
    s.append(f'''  </ul>
</section>
<section id="dissertation">
  <h2>En dissertation</h2>
  <article class="plan">
    <h3>{joli(f['sujet'])}</h3>
    <p><strong>Problème :</strong> {joli(f['probleme'][0].lower() + f['probleme'][1:])}</p>
    <ol class="parties">''')
    for p in f['plan']:
        s.append(f"      <li><strong>{joli(p['these'])}</strong><br>{joli(p['argument'])} <em>{joli(p['auteur'])}</em></li>")
    autres = [g for g in ordonner(fiches) if g is not f and {g['a'], g['b']} & {f['a'], f['b']}]
    liste = lambda n: ''.join(f'<li><a href="{g["id"]}.html">{joli(nom(g["b"] if g["a"] == n else g["a"]))}</a></li>' for g in autres if n in (g['a'], g['b']))
    s.append(f'''    </ol>
    <p><strong>Pourquoi cet ordre :</strong> {joli(f['ordre'])}</p>
  </article>
  <dl class="outils-croisement">
    <dt><span class="repere r-exemple">Un exemple</span></dt><dd>{joli(f['exemple'])}</dd>
    <dt><span class="repere r-probleme">Un piège</span></dt><dd>{joli(f['piege'])}</dd>
  </dl>
  <p class="suite-croisement"><a class="bouton" href="../croiser-exercices.html#{f['id']}">M’exercer sur ce croisement</a></p>
</section>
<section id="suite">
  <h2>Pour aller plus loin</h2>
  <ul class="plus-loin">''')
    if f['famille']:
        s.append(f"    <li>Le texte complet du cours : <a href=\"../{f['a']}/cours.html#avec-{f['b']}\">dans le cours sur {a}</a> et <a href=\"../{f['b']}/cours.html#avec-{f['a']}\">dans le cours sur {b}</a></li>")
    s.append(f'''    <li>Les cours entiers : <a href="../{f['a']}/cours.html">{A}</a> et <a href="../{f['b']}/cours.html">{B}</a></li>
  </ul>
  <h3>{A} se croise aussi avec</h3>
  <ul class="pastilles">{liste(f['a'])}</ul>
  <h3>{B} se croise aussi avec</h3>
  <ul class="pastilles">{liste(f['b'])}</ul>
</section>
</main>
</body>
</html>
''')
    return '\n'.join(s)

def carte(fiches):
    """Les notions sur un ovale, rangées par famille. Chaque trait est un croisement."""
    ordre, pas, vide = [], 0, .55  # un petit écart sépare deux familles
    for _, _, membres in FAMILLES:
        for n in membres:
            ordre.append((n, pas)); pas += 1
        pas += vide
    place = {}
    for n, p in ordre:
        angle = 2 * math.pi * p / pas - math.pi / 2
        place[n] = (250 * math.cos(angle), 385 * math.sin(angle))
    traits = []
    for f in ordonner(fiches):
        (x1, y1), (x2, y2) = place[f['a']], place[f['b']]
        d = f'M{x1:.0f} {y1:.0f}Q{(x1 + x2) * .22:.0f} {(y1 + y2) * .22:.0f} {x2:.0f} {y2:.0f}'
        traits.append(f'<a href="croisements/{f["id"]}.html" class="trait{" fam-" + TEINTE[f["a"]] if f["famille"] else ""}" data-de="{f["a"]} {f["b"]}" tabindex="-1" aria-hidden="true"><title>{joli(titre(f))}. {joli(f["question"])}</title><path class="prise" d="{d}"/><path class="vu" d="{d}"/></a>')
    points = []
    for n, (x, y) in place.items():
        cote = 'middle' if abs(x) < 5 else 'start' if x > 0 else 'end'
        dx, dy = (0, -24 if y < 0 else 42) if cote == 'middle' else (20 if x > 0 else -20, 9)
        long = len(court(n)) * 17 + 40
        gauche = x - long / 2 if cote == 'middle' else x - 22 if cote == 'start' else x - long + 22
        haut = y - 58 if cote == 'middle' and y < 0 else y - 32
        points.append(f'<a href="#{n}" class="noeud fam-{TEINTE[n]}" data-notion="{n}"><rect x="{gauche:.0f}" y="{haut:.0f}" width="{long}" height="{76 if cote == "middle" else 64}" rx="14"/><circle cx="{x:.0f}" cy="{y:.0f}" r="11"/><text x="{x + dx:.0f}" y="{y + dy:.0f}" text-anchor="{cote}">{court(n)}</text></a>')
    return f'''<svg id="carte-notions" viewBox="-440 -455 880 890" role="group" aria-label="Les 17 notions et leurs croisements">
{chr(10).join(traits)}
{chr(10).join(points)}
</svg>'''

def page_centrale(fiches):
    fiches = ordonner(fiches)
    items = '\n'.join(f'''<li data-de="{f['a']} {f['b']}"><a href="croisements/{f['id']}.html"><strong>{joli(titre(f))}</strong><span>{joli(f['question'])}</span></a></li>''' for f in fiches)
    legende = ''.join(f'<li class="fam-{teinte}">{joli(x)}</li>' for teinte, x, _ in FAMILLES)
    options = ''.join(f'<option value="{n}">{nom(n)}</option>' for n in NOTIONS)
    return tete('Croiser les notions', f'{len(fiches)} croisements entre les 17 notions du programme de philosophie : lien, auteurs, problématique et plan.', '', ['croiser.css', 'croiser.js'], 'carte') + f'''<main class="page-croiser">
<header>
  <h1>Croiser les notions</h1>
  <p class="chapeau">Un sujet de bac nomme rarement une seule notion. Choisis-en une sur la carte pour voir ce qui la relie aux autres.</p>
</header>
<div class="carte-et-liste">
<section class="cote-carte" aria-label="Carte des notions">
{carte(fiches)}
<ul class="legende-familles">{legende}</ul>
</section>
<section class="cote-liste" aria-labelledby="titre-liste">
  <div class="tete-liste">
    <h2 id="titre-liste" role="status" tabindex="-1">Les {len(fiches)} croisements</h2>
    <label class="choix-notion" hidden>Notion <select id="choix-notion"><option value="">Toutes</option>{options}</select></label>
  </div>
  <ul id="croisements">
{items}
  </ul>
</section>
</div>
<section class="bande">
  <h2>S’exercer</h2>
  <p>Repérer les notions d’un sujet, trouver le lien, poser le problème, choisir ses auteurs et bâtir le plan. Chaque réponse est expliquée.</p>
  <p><a class="bouton" href="croiser-exercices.html">Commencer</a></p>
</section>
</main>
</body>
</html>
'''

def section_cours(n, fiches, allege=False):
    """Ce qu'un cours dit des autres notions. Les liens de famille sont déjà expliqués dans le cours : on y renvoie."""
    siens = [f for f in ordonner(fiches) if n in (f['a'], f['b'])]
    autre = lambda f: f['b'] if f['a'] == n else f['a']
    famille, loin = [f for f in siens if f['famille']], [f for f in siens if not f['famille']]
    s = ['<!-- notions liées : fabriqué par construire/croiser.py -->', '<section id="croisements" class="mouvement">', '<h2>Notions liées</h2>']
    puce = lambda f: f'<li id="lien-{autre(f)}"><a href="../croisements/{f["id"]}.html"><strong>{joli(nom(autre(f)))}</strong></a><br>{joli(f["question"])}</li>'
    if allege:
        s += [f'<p id="lien-0">Un sujet mêle souvent {nom(n, True)} à une autre notion. Voici les questions qui les relient.</p>', '<ul class="croises">', *map(puce, siens), '</ul>']
    else:
        s += [f'<p id="lien-0">Un sujet mêle souvent {nom(n, True)} à une notion d’une autre famille. Voici les rencontres les plus utiles, avec les passages où t’appuyer.</p>']
        for f in loin:
            m = autre(f)
            noms = ', '.join(f'<a href="../croisements/{f["id"]}.html#{x["id"]}">{joli(x["nom"])}</a>' for x in f['auteurs'])
            s += [f'<article class="croise" id="lien-{m}">', f'<h3>{joli(nom(n))} et {joli(nom(m, True))}</h3>',
                  f'<p id="lien-{m}-1"><strong>{joli(f["question"])}</strong> {joli(f["lien"])}</p>',
                  f'<p id="lien-{m}-2">{joli(f["ba"] if f["a"] == n else f["ab"])}</p>',
                  f'<p id="lien-{m}-3"><strong>À ne pas confondre.</strong> {joli(f["difference"])}</p>',
                  f'<p id="lien-{m}-4"><strong>Auteurs :</strong> {noms}. <strong>Un sujet :</strong> {joli(f["sujet"])}</p>',
                  f'<p id="lien-{m}-5"><a href="../croisements/{f["id"]}.html">Voir les passages, le problème et le plan</a></p>', '</article>']
        s += [f'<h3 id="lien-famille">Dans la même famille</h3>', f'<p id="lien-famille-1">Le cours vient de les expliquer. Chaque page ajoute une problématique et un plan.</p>', '<ul class="croises">', *map(puce, famille), '</ul>']
    s += ['</section>', '<!-- fin des notions liées -->']
    return '\n'.join(s) + '\n'

def placer(source, bloc):
    source = re.sub(r'<!-- notions liées.*?<!-- fin des notions liées -->\n+', '', source, flags=re.S)
    source = re.sub(r' *<a href="#croisements">.*?</a>\n', '', source)
    assert source.count('<section id="bilan-cours"') == 1 and source.count('<a href="#bilan-cours">') == 1
    source = source.replace('<section id="bilan-cours"', bloc + '\n<section id="bilan-cours"')
    return re.sub(r'( *)(<a href="#bilan-cours">)', r'\1<a href="#croisements">Notions liées</a>\n\1\2', source, count=1)

def par_chapitre(fiches):
    """{notion: {ch3: [[autre notion, page, question], …]}} : ce que lecture.js montre à côté de chaque chapitre."""
    sortie = {n: {} for n in NOTIONS}
    for f in ordonner(fiches):
        for n, m in ((f['a'], f['b']), (f['b'], f['a'])):
            for ch in sorted({p['chapitre'] for x in f['auteurs'] for p in x['passages'] if p['notion'] == n}):
                sortie[n].setdefault(f'ch{ch}', []).append([nom(m), f"../croisements/{f['id']}.html", f['question']])
    return sortie

def donnees(fiches):
    garder = ('id', 'a', 'b', 'question', 'lien', 'difference', 'sujet', 'probleme', 'faux', 'ordre')
    return {'notions': NOMS, 'croisements': [{**{k: f[k] for k in garder},
        'auteurs': [[x['nom'], x['idee'], x['passages'][0]['lien']] for x in f['auteurs']], 'plan': [[p['these'], p['auteur'], p['argument']] for p in f['plan']]} for f in ordonner(fiches)], 'sujets': lire_sujets()}

def fabriquer():
    """Tous les fichiers fabriqués : {chemin: contenu}."""
    fiches = lire()
    sortie = {DOSSIER / f"{f['id']}.html": page_croisement(f, fiches) for f in fiches}
    sortie[RACINE / 'croiser.html'] = page_centrale(fiches)
    texte = json.dumps(donnees(fiches), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    sortie[RACINE / 'donnees' / 'croisements.js'] = f'// Fabriqué par construire/croiser.py : ne pas modifier à la main.\nwindow.CROISER = {texte};\n'
    for n in NOTIONS:
        for p, allege in (('cours', False), ('cours-allege', True)):
            chemin = RACINE / n / f'{p}.html'
            sortie[chemin] = placer(chemin.read_text('utf8'), section_cours(n, fiches, allege))
    return sortie

if __name__ == '__main__':
    DOSSIER.mkdir(exist_ok=True)
    faits = fabriquer()
    for vieux in set(DOSSIER.glob('*.html')) - set(faits):
        vieux.unlink()
    changes = 0
    for chemin, contenu in faits.items():
        if not chemin.exists() or chemin.read_text('utf8') != contenu:
            chemin.write_text(contenu, 'utf8'); changes += 1
    print(sum(c.parent == DOSSIER for c in faits), 'croisements,', changes, 'fichiers mis à jour')
