"""Fabrique le répertoire des philosophes à partir de repertoire.txt et des fiches d'auteurs : python3 construire/repertoire.py

- philosophes.html : la liste, avec sa recherche et ses filtres ;
- philosophes/<auteur>.html : une page par auteur, où chaque thèse reste rattachée à sa notion et à son œuvre.
Rien n'est réécrit ici : les thèses, les citations et les dialogues sont ceux des fiches.
"""
import html
import re
from bs4 import BeautifulSoup
from extraire import RACINE, NOTIONS, OEUVRES, page, t
import croiser
import index
from croiser import joli, nom, TEINTE, FAMILLES

DOSSIER = RACINE / 'philosophes'
EPOQUES = {'antique': 'Antiquité et Moyen Âge', 'moderne': 'Période moderne', 'contemporaine': 'Période contemporaine'}
NOMS = {i: x[0] for i, x in index.PHILOSOPHES.items()}
ORDRE = [n for _, _, membres in FAMILLES for n in membres]
RUBRIQUE = ('Les philosophes', [('philosophes.html', 'Les philosophes'), ('croiser.html', 'Croiser les notions')])
# Les fiches ne donnent pas toutes la même date quand elle est incertaine.
DATES = {'platon': 'vers 428-348 av. J.-C.', 'epictete': 'vers 50-130', 'rabelais': 'vers 1483 ou 1494-1553'}
# Les personnages d'une œuvre mènent à son auteur : c'est chez lui qu'on les étudie.
MOTIFS = {i: x.split()[-1] for i, x in NOMS.items()} | {
    'platon': 'Platon|Socrate|Calliclès|Thrasymaque', 'sophocle': 'Sophocle|Antigone', 'laboetie': 'La Boétie', 'sceptiques': '[Ss]ceptiques'}
MOTIFS = {i: re.compile(rf'(?<![\w-])(?:{m})(?![\w-])') for i, m in MOTIFS.items()}
TITRES = {n: {c['id']: re.sub(r'^\d+\.\s*', '', t(c.h3)) for c in croiser.COURS[n].select('article.chapitre')} for n in NOTIONS}
FACE, CITATIONS = 'Face aux autres', ('Citations', 'Citation')
CONNUES = {'Qui est-il ?', 'Le problème', 'Sa thèse', 'Son raisonnement', 'Argument', 'Œuvres et passages', 'Œuvre', 'Œuvres', 'Concepts', *CITATIONS, 'Exemples', 'Objections et réponses', 'Limite', FACE, 'En dissertation'}
MONTRES = 8  # au-delà, la suite se déplie

def lire():
    """repertoire.txt : {auteur: époque, programme, qui, P, F, D}."""
    sortie = {}
    for l in croiser.lignes('repertoire.txt'):
        if l.startswith('== '):
            i, epoque, programme, qui = [x.strip() for x in l[3:].split('|')]
            assert i in NOMS and i not in sortie and epoque in EPOQUES and programme in ('', '*'), l
            f = sortie[i] = {'epoque': epoque, 'programme': bool(programme), 'qui': qui, 'P': '', 'F': '', 'D': []}
        elif l[0] == 'D':
            f['D'].append(l[2:])
        else:
            assert l[0] in 'PF' and l[1] == ' ' and not f[l[0]], l
            f[l[0]] = l[2:]
    assert set(sortie) == set(NOMS), set(sortie) ^ set(NOMS)
    return sortie

def importer(noeud, n):
    """Le contenu d'un passage, sans ses repères, avec des liens qui partent du dossier philosophes/."""
    copie = BeautifulSoup(noeud.decode_contents(), 'html.parser')
    for e in copie.select('[id]'):
        del e['id']
    for a in copie.select('a[href]'):
        if a['href'][0] == '#':
            a['href'] = f'../{n}/auteurs.html{a["href"]}'
        elif not re.match(r'\w+:|\.\./', a['href']):
            a['href'] = f'../{n}/{a["href"]}'
    return re.sub(r' ([?!:;»])', '\u00a0\\1', str(copie).strip()).replace('« ', '«\u00a0')

def qui_parle(texte):
    return [i for i, m in MOTIFS.items() if m.search(texte)]

def rassembler():
    """Les fiches de chaque auteur, puis ce que les fiches disent des liens entre auteurs."""
    auteurs = lire()
    for f in auteurs.values():
        f.update(theses=[], face=[], duels=[], croisements=[], oeuvres=[])
    for n in ORDRE:
        for art in page(n, 'auteurs').select('article.auteur'):
            f = auteurs[index.MEME_AUTEUR.get(art['id'], art['id'])]
            rubriques = {t(a).replace('\u00a0', ' '): b for a, b in zip(art.select('dl > dt'), art.select('dl > dd'))}
            chapitres = list(dict.fromkeys(a['href'].split('#')[1] for a in art.select_one('.oeuvre').select('a[href^="cours.html#ch"]')))
            f['theses'].append({'notion': n, 'fiche': f'{n}/auteurs.html#{art["id"]}', 'these': importer(art.select_one('.these'), n), 'chapitres': chapitres,
                                'dates': re.split(r' ?Dans le cours', t(art.select_one('.oeuvre')))[0].strip(), 'rubriques': rubriques})
    for i, f in auteurs.items():
        assert f['theses'], i
        f['nom'] = NOMS[i]
        dates = DATES.get(i) or f['theses'][0]['dates']
        f['dates'] = dates if dates.endswith(('J.-C.', ')')) else dates.rstrip('.')
        for x in f['theses']:
            if FACE in x['rubriques']:
                for li in x['rubriques'][FACE].select('li'):
                    autres = [j for j in qui_parle(t(li.strong)) if j != i] if li.strong else []
                    ligne = importer(li, x['notion'])
                    f['face'].append((autres, x['notion'], ligne, None))
                    for j in autres:
                        auteurs[j]['face'].append(([i], x['notion'], ligne, i))
    for n in ORDRE:
        for li in page(n, 'fiche').select('ul.duels')[0].select('li'):
            for i in qui_parle(t(li.strong)):
                auteurs[i]['duels'].append((n, importer(li, n), li['id']))
    for g in croiser.ordonner(croiser.lire()):
        for x in g['auteurs']:
            auteurs[x['id']]['croisements'].append((g['id'], croiser.titre(g), x['idee']))
    par_nom = {x['nom']: x for x in auteurs.values()}
    for titre, auteur, liens in index.fabriquer()['index']['oeuvres']:
        par_nom[auteur]['oeuvres'].append((titre, [NOTIONS[i] for i, _ in liens]))
    return auteurs

def presentation(f):
    """La présentation écrite pour le répertoire ou, à défaut, la plus complète des fiches."""
    if f['P']:
        return f'<p>{joli(f["P"])}</p>'
    candidats = [importer(x['rubriques']['Qui est-il ?'], x['notion']) for x in f['theses'] if 'Qui est-il ?' in x['rubriques']]
    assert candidats, f['nom']
    return max(candidats, key=len)

def deplier(items, mot, un_de_plus):
    """Les premiers éléments, puis le reste à déplier."""
    debut, reste = items[:MONTRES], items[MONTRES:]
    s = '<ul class="liens-philo">\n' + '\n'.join(debut) + '\n</ul>'
    if reste:
        s += f'\n<details class="suite-philo"><summary>{f"Voir {len(reste)} {mot}" if len(reste) > 1 else f"Voir {un_de_plus}"}</summary><ul class="liens-philo">\n' + '\n'.join(reste) + '\n</ul></details>'
    return s

def bloc_these(x, ouvert):
    n, r = x['notion'], x['rubriques']
    prendre = lambda *cles: next((importer(r[c], n) for c in cles if c in r), '')
    lignes = [('En détail', 'r-idee', prendre('Sa thèse')), ('Son argument', 'r-idee', prendre('Argument')), ('Œuvres et passages', 'r-citation', prendre('Œuvres et passages', 'Œuvre', 'Œuvres')),
              ('Concepts', '', prendre('Concepts')), ('Citations', 'r-citation', prendre(*CITATIONS)), ('Limite', 'r-probleme', prendre('Limite')), ('Sujets où s’en servir', '', prendre('En dissertation'))]
    # Une rubrique propre à une fiche (« Cinq textes, cinq arguments ») passe avant les concepts.
    lignes[3:3] = [(c, '', importer(v, n)) for c, v in r.items() if c not in CONNUES]
    dl = '\n'.join(f'<dt>{f"<span class={chr(34)}repere {c}{chr(34)}>{titre}</span>" if c else titre}</dt><dd>{contenu}</dd>' for titre, c, contenu in lignes if contenu)
    cours = ''.join(f'<li><a href="../{n}/cours.html#{c}">Chapitre {c[2:]} : {joli(TITRES[n][c])}</a></li>' for c in x['chapitres'])
    probleme = f'\n<div class="probleme-philo">{prendre("Le problème")}</div>' if 'Le problème' in r else ''
    return f'''<article class="these-notion fam-{TEINTE[n]}" id="{n}">
<h3>{joli(nom(n))}</h3>{probleme}
<p class="these">{x['these']}</p>
<details{' open' if ouvert else ''}><summary>{'Argument, œuvre et citations' if 'Argument' in r else 'Œuvres, concepts et citations'}</summary>
<dl>
{dl}
</dl>
</details>
<ul class="suite-these"><li><a href="../{x['fiche']}">La fiche complète</a></li>{cours}</ul>
</article>'''

def page_auteur(i, auteurs):
    f = auteurs[i]
    theses, plusieurs = f['theses'], len(f['theses']) > 1
    s = [croiser.tete(f['nom'], f"{f['nom']} pour le bac de philosophie : {f['qui']}. Ses thèses par notion, ses œuvres, ses citations et ses dialogues.", '../', ['philosophes.css'], rubrique=RUBRIQUE, fabrique='repertoire')]
    au_programme = '<li class="officiel">Au programme officiel</li>' if f['programme'] else '<li>Hors de la liste officielle</li>'
    s.append(f'''<main class="cours philosophe">
<header>
  <p class="fil-philo"><a href="../philosophes.html">Les philosophes</a></p>
  <h1>{joli(f['nom'])}</h1>
  <p class="chapeau">{joli(f['qui'])}</p>
  <ul class="carte-identite"><li>{joli(f['dates'])}</li><li>{EPOQUES[f['epoque']]}</li>{au_programme}</ul>
</header>
<section id="presentation">
{presentation(f)}''')
    if f['F']:
        s.append(f'<p class="definition"><strong>Le fil de sa pensée.</strong> {joli(f["F"])}</p>')
    if i in OEUVRES:
        nom_oeuvre = joli(t(page(i, 'cours').h1.find(string=True, recursive=False)))
        s.append(f'<p class="lien-oeuvre"><strong>Étudier l’œuvre :</strong> <a href="../{i}/cours.html"><cite>{nom_oeuvre}</cite> expliqué, avec des vidéos</a>, <a href="../{i}/carte.html">la carte mentale</a>.</p>')
    s.append('</section>')
    if plusieurs:
        lignes = '\n'.join(f'<tr><th scope="row"><a href="#{x["notion"]}">{joli(nom(x["notion"]))}</a></th><td>{x["these"]}</td></tr>' for x in theses)
        s.append(f'<section id="coup-d-oeil">\n<h2>Une thèse par notion</h2>\n<table class="coup-d-oeil"><thead><tr><th scope="col">Notion</th><th scope="col">Thèse</th></tr></thead><tbody>\n{lignes}\n</tbody></table>\n</section>')
    if f['D']:
        s.append('<section id="confondre">\n<h2>À ne pas confondre</h2>\n<ul class="confondre">' + ''.join(f'<li>{joli(x)}</li>' for x in f['D']) + '</ul>\n</section>')
    if plusieurs and f['oeuvres']:
        lignes = ''.join(f'<li><cite>{joli(titre)}</cite> <span>{", ".join(f"<a href={chr(34)}#{n}{chr(34)}>{joli(nom(n, True))}</a>" for n in notions)}</span></li>' for titre, notions in sorted(f['oeuvres'], key=lambda x: -len(x[1])))
        s.append(f'<section id="oeuvres">\n<h2>Ses œuvres, et où elles servent</h2>\n<ul class="oeuvres">{lignes}</ul>\n</section>')
    s.append(f'<section id="theses">\n<h2>{"Ses thèses en détail" if plusieurs else "Sa thèse"}</h2>')
    s += [bloc_these(x, len(theses) <= 3) for x in theses]
    s.append('</section>')
    if f['duels'] or f['face']:
        s.append('<section id="dialogues">\n<h2>Face aux autres philosophes</h2>')
        if f['duels']:
            s.append('<h3>Les grandes oppositions</h3>')
            s.append(deplier([f'<li>{x} <a class="etiquette-notion" href="../{n}/fiche.html#{repere}">{joli(nom(n))}</a></li>' for n, x, repere in f['duels']], 'autres oppositions', 'une autre opposition'))
        if f['face']:
            s.append('<h3>Ce qui les rapproche et ce qui les sépare</h3>')
            s.append(deplier(dialogues(f), 'autres auteurs', 'un autre auteur'))
        s.append('</section>')
    if f['croisements']:
        s.append('<section id="croisements">\n<h2>Quand deux notions se croisent</h2>')
        s.append(deplier([f'<li><a href="../croisements/{g}.html#{i}"><strong>{joli(titre)}</strong></a> {joli(idee)}</li>' for g, titre, idee in f['croisements']], 'autres croisements', 'un autre croisement'))
        s.append('</section>')
    s.append('</main>\n</body>\n</html>\n')
    return '\n'.join(s)

def dialogues(f):
    """Une ligne par auteur rencontré, les plus fréquents d'abord. Chaque comparaison garde sa notion."""
    groupes, seuls = {}, []
    for autres, n, ligne, vient_de in f['face']:
        if not autres:
            seuls.append(f'<li><p>{ligne} <span class="etiquette-notion">{joli(nom(n))}</span></p></li>')
            continue
        groupe = groupes.setdefault(autres[0], {})
        if not vient_de:  # sa propre fiche passe avant celle de l'autre ; le nom est déjà dans le titre
            groupe[n] = ' '.join(filter(None, [groupe.get(n, '') if n in groupe and not groupe[n].endswith('</span>') else '', sans_nom(ligne)]))
        elif n not in groupe:
            groupe[n] = f'{ligne} <span class="etiquette-notion">fiche {de(NOMS[vient_de])}</span>'
    return [f'<li><h4><a href="{j}.html">{joli(NOMS[j])}</a></h4>' + ''.join(f'<p><span class="ou-philo">{joli(nom(n))}</span> {x}</p>' for n, x in l.items()) + '</li>'
            for j, l in sorted(groupes.items(), key=lambda x: -len(x[1]))] + seuls

def sans_nom(ligne):
    """« <strong>Spinoza :</strong> pour Sartre… » devient « Pour Sartre… » sous le nom de Spinoza. Deux noms, ou un nom qui fait partie de la phrase, restent."""
    m = re.match(r'<strong>([^<]*?)\s*:\s*</strong>\s*(.)(.*)', ligne, re.S)
    return m[2].upper() + m[3] if m and len(qui_parle(m[1])) == 1 else ligne

def de(x):
    return joli(f'd’{x}' if re.match('[AEÉIOU]', x) else f'de {x}')

def page_centrale(auteurs):
    from unicodedata import normalize
    dernier = lambda i: normalize('NFD', re.sub(r'^La ', '', MOTIFS[i].pattern.split('(?:')[1].split(')')[0].split('|')[0].strip('[]'))).lower()
    cartes = []
    for i in sorted(auteurs, key=dernier):
        f = auteurs[i]
        notions = [x['notion'] for x in f['theses']]
        pastilles = ', '.join(joli(croiser.court(n)) for n in notions)
        cartes.append(f'<li data-notions="{" ".join(notions)}" data-epoque="{f["epoque"]}"{" data-programme" if f["programme"] else ""} data-mots="{html.escape(index.simple(f["nom"] + " " + index.PHILOSOPHES[i][1] + " " + f["qui"] + " " + " ".join(o for o, _ in f["oeuvres"])))}"><a href="philosophes/{i}.html"><strong>{joli(f["nom"])}</strong><span>{joli(f["qui"])}</span> <small>{joli(f["dates"])}</small> <small class="ses-notions">{pastilles}</small></a></li>')
    options = ''.join(f'<option value="{n}">{joli(nom(n))}</option>' for n in ORDRE)
    epoques = ''.join(f'<option value="{e}">{x}</option>' for e, x in EPOQUES.items())
    officiels = sum(f['programme'] for f in auteurs.values())
    return croiser.tete('Les philosophes', f'{len(auteurs)} philosophes, écrivains et savants pour le bac de philosophie : leurs thèses par notion, leurs œuvres, leurs citations et leurs désaccords.', '', ['philosophes.css', 'philosophes.js'], 'philosophes.html', RUBRIQUE, 'repertoire') + f'''<main class="page-philosophes">
<header>
  <h1>Les philosophes</h1>
  <p class="chapeau">Une page par auteur : ses thèses dans chaque notion, dans quelle œuvre, et avec qui il discute.</p>
</header>
<form class="filtres" role="search" hidden>
  <label>Chercher <input type="search" id="chercher" autocomplete="off" placeholder="Un nom, une œuvre…"></label>
  <label>Notion <select id="par-notion"><option value="">Toutes</option>{options}</select></label>
  <label>Époque <select id="par-epoque"><option value="">Toutes</option>{epoques}</select></label>
  <label class="case"><input type="checkbox" id="officiels"> Seulement la liste officielle</label>
</form>
<p id="combien" role="status">{len(auteurs)} auteurs, dont {officiels} de la liste officielle du bac</p>
<ul id="philosophes">
{chr(10).join(cartes)}
</ul>
<p id="aucun" hidden>Aucun auteur ne correspond. <button type="button" id="effacer">Tout afficher</button></p>
</main>
</body>
</html>
'''

def fabriquer():
    auteurs = rassembler()
    return {DOSSIER / f'{i}.html': page_auteur(i, auteurs) for i in auteurs} | {RACINE / 'philosophes.html': page_centrale(auteurs)}

if __name__ == '__main__':
    DOSSIER.mkdir(exist_ok=True)
    faits = fabriquer()
    for vieux in set(DOSSIER.glob('*.html')) - set(faits):
        vieux.unlink()
    changes = 0
    for chemin, contenu in faits.items():
        if not chemin.exists() or chemin.read_text('utf8') != contenu:
            chemin.write_text(contenu, 'utf8'); changes += 1
    print(len(faits) - 1, 'philosophes,', changes, 'fichiers mis à jour')
