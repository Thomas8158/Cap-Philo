"""Fabrique ce qui sert à chercher et à se repérer, à partir des pages :

  donnees/index.js    notions, auteurs, œuvres, définitions, citations, chapitres, plans, vidéos, œuvres étudiées
  donnees/textes.js   le texte des cours, chargé seulement quand on cherche
  <notion>/mots.js    les définitions à savoir, chapitre par chapitre

Écrits à la main, et repris ici : philosophes.txt, themes.txt et glossaire.txt.
À relancer après toute correction d'une page : python3 construire/index.py
"""
import collections
import json
import re
import unicodedata
from extraire import RACINE, NOTIONS, OEUVRES, page, t, sans
import bac
import croiser
import reperes_bac

ICI = RACINE / 'construire'
DONNEES = RACINE / 'donnees'
MEME_AUTEUR = {'boetie': 'laboetie'}
# Un même livre est parfois nommé de deux façons dans les fiches : la seconde devient la première.
MEME_OEUVRE = {
    'Politique': 'La Politique', 'République': 'La République', 'Généalogie de la morale': 'La Généalogie de la morale',
    'Eichmann à Jérusalem. Rapport sur la banalité du mal': 'Eichmann à Jérusalem', 'Second Traité du gouvernement civil': 'Second traité du gouvernement civil',
    'Émile': 'Émile ou De l’éducation', 'Candide ou l’Optimisme': 'Candide', 'Le Savant et le politique': 'Le Savant et le Politique',
    'Discours sur l’origine de l’inégalité': 'Discours sur l’origine et les fondements de l’inégalité parmi les hommes',
    'Réponse à la question : qu’est-ce que les Lumières ?': 'Qu’est-ce que les Lumières ?', 'Leçons sur l’esthétique': 'Cours d’esthétique',
    'Il Saggiatore': 'L’Essayeur', 'Resistance to Civil Government': 'La Désobéissance civile',
    'Le Métier et la vocation d’homme politique': 'La Politique comme vocation', 'Politik als Beruf': 'La Politique comme vocation',
    'Traité de pédagogie': 'Réflexions sur l’éducation',
}

def lignes(nom):
    return [l for l in (ICI / nom).read_text('utf8').splitlines() if l.strip() and l[0] != '#']

def simple(x):
    x = unicodedata.normalize('NFD', x.lower().replace('œ', 'oe').replace('æ', 'ae'))
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in x if not unicodedata.combining(c))).strip()

def cle(x):
    """« Désirs vains » et « désir vain » sont le même mot."""
    return ' '.join(re.sub(r'[sx]$', '', m) for m in simple(re.sub(r'\(.*?\)', '', x)).split())

def maj(x):
    return x[:1].upper() + x[1:]

def lire_glossaire():
    g, notion = {}, None
    for l in lignes('glossaire.txt'):
        if l[0] == '[':
            notion = l.strip('[] ')
            assert notion in NOTIONS, l
        else:
            mot, _, sens = l.partition(' = ')
            assert sens and (notion, cle(mot)) not in g, l
            g[notion, cle(mot)] = (mot, sens)
    return g

PHILOSOPHES = {i: (nom, autres) for i, nom, autres in (l.split('|') for l in lignes('philosophes.txt'))}
THEMES = dict(l.split(': ', 1) for l in lignes('themes.txt'))
GLOSSAIRE = lire_glossaire()
sans_article = lambda x: ' '.join(m for m in cle(x).split() if m not in ('le', 'la', 'l'))
SENS = {(n, sans_article(mot)): sens for (n, _), (mot, sens) in GLOSSAIRE.items()}

def definitions(notion):
    """Les définitions déjà écrites dans les fiches d'auteurs et dans la fiche de la notion."""
    sortie = []
    for li in page(notion, 'auteurs').select('article.auteur dd li'):
        if li.strong and t(li.find_parent('dd').find_previous_sibling('dt')) == 'Concepts':
            mot, art = t(li.strong).rstrip(' :.\u00a0'), li.find_parent('article')
            # Plusieurs mots dans la même ligne (« Liberté naturelle…, civile…, morale… ») se lisent ensemble.
            sens = t(li) if len(li.select('strong')) > 1 else sans(li, 'strong')
            sens = re.sub(r'^\(ou ([^)]*)\)\s*:\s*(.)', lambda m: f'Ou {m[1]} : {m[2]}', sens)
            if len(sens.split()) < 3:  # la fiche nomme le concept et l'explique ailleurs
                sens = SENS.get((notion, sans_article(mot)), sens)
                assert sens and sens[0] != '(', f'à définir dans glossaire.txt : [{notion}] {mot}'
            sortie.append((mot, sens, f"{notion}/auteurs.html#{li['id']}"))
    for li in page(notion, 'fiche').select('.paires li'):
        mots, sens = t(li.strong).split(' / '), sans(li, 'strong').split(' / ')
        lien = f"{notion}/fiche.html#{li['id']}"
        # Les deux côtés d'une distinction se lisent ensemble : séparés, ils ne définissent plus rien.
        texte = ' ; '.join(f"{maj(a)} : {b.rstrip('.')}" for a, b in zip(mots, sens)) + '.' if len(mots) == len(sens) else sans(li, 'strong')
        sortie.append((t(li.strong), texte, lien))
    return sortie

def mots_du_chapitre(chapitre, notion):
    for p in chapitre.select('.retenir p'):
        if t(p).startswith('À savoir définir'):
            liste = re.sub(r'^À savoir définir\s*:\s*', '', t(p)).rstrip('.')
            reste, sortie = liste.split(', '), []
            while reste:  # « liberté naturelle, civile et morale » est une seule entrée
                deux = ', '.join(reste[:2])
                if len(reste) > 1 and (notion, cle(deux)) in GLOSSAIRE:
                    sortie.append(deux); reste = reste[2:]
                else:
                    sortie.append(reste.pop(0))
            return sortie
    return []

def passages(cours):
    """Le texte d'une page de cours, passage par passage, pour la recherche."""
    sortie = []
    for section in cours.select('main > section'):
        if section['id'] in ('croisements', 'plans', 'videos', 'sources', 'tester', 'caverne'):
            continue
        for e in section.select('p[id], dl dd[id], .retenir li[id], details[id]'):
            if e.name == 'p' and e.find_parent(['details', 'blockquote', 'li', 'dd']) or 'rang' in e.get('class', []) or 'À savoir définir' in t(e)[:20]:
                continue
            c = e.find_parent('article', class_='chapitre')
            sortie.append([e['id'], int(c['id'][2:]) if c else 0, t(e) if e.name != 'details' else f'{t(e.summary)} {sans(e, "summary")}'])
    return sortie

def oeuvre(o):
    """Une œuvre étudiée : ce que la recherche doit y trouver. Les adresses sont relatives à la page."""
    cours = page(o, 'cours')
    return {
        'id': o, 'nom': t(cours.select_one('.entete nav')) and cours.select_one('.entete nav')['aria-label'], 'texte': t(cours.select_one('.chapeau')),
        'chapitres': [[int(c['id'][2:]), re.sub(r'^\d+\.\s*', '', t(c.h3)), re.sub(r'^La réponse\.?\s*', '', t(c.select_one('.retenir p')))] for c in cours.select('article.chapitre')],
        'mots': [[maj(t(dt)), t(dd), dd['id']] for dt, dd in zip(cours.select('#mots-italiens dt'), cours.select('#mots-italiens dd'))],
        'citations': [[t(bq.q), t(bq.footer), bq['id']] for bq in cours.select('article.chapitre blockquote.cle')],
        'plans': [[t(p.h3), re.sub(r'^Problème\s*:\s*', '', next(t(x) for x in p.find_all('p', recursive=False) if re.match('Problème', t(x)))), p['id']] for p in cours.select('#plans .plan')],
        'videos': [[t(li.a), t(li.span), li['id']] for li in cours.select('#videos li')],
    }

def fabriquer():
    auteurs, oeuvres, citations = {}, {}, {}
    chapitres, plans, videos, concepts, textes, mots, sans_definition = [], [], [], {}, {}, {}, []
    notions = []
    for i, n in enumerate(NOTIONS):
        fiche, cours, dossier = page(n, 'fiche'), page(n, 'cours'), page(n, 'auteurs')
        nom = t(fiche.h1)
        notions.append([n, nom, re.sub(r'^Définition\.\s*', '', t(fiche.select('.tete .definition')[0])), THEMES[n],
                        re.sub(r'^Problème central\.\s*', '', t(fiche.select('.tete .definition')[1]))])

        for art in dossier.select('article.auteur'):
            a = MEME_AUTEUR.get(art['id'], art['id'])
            auteurs.setdefault(a, []).append([i, art['id'], t(art.select_one('.these'))])
            for dt, dd in zip(art.select('dl > dt'), art.select('dl > dd')):
                if t(dt).startswith('Œuvre'):
                    for bloc in dd.select('li') or [dd]:
                        if bloc.cite:
                            titre = t(bloc.cite).replace('\u00a0', ' ')
                            titre = MEME_OEUVRE.get(titre, titre)
                            lien = [i, f"auteurs.html#{bloc.get('id') or art['id']}"]
                            liens = oeuvres.setdefault((a, simple(titre)), [titre, []])[1]
                            if all(x[0] != i for x in liens):
                                liens.append(lien)

        def citer(bq, page_, auteur):
            if not bq.q:
                return
            texte, source = t(bq.q), t(bq.footer)
            if auteur and simple(auteur.split()[-1]) not in simple(source):
                source = f'{auteur}, {source}'
            c = citations.setdefault(simple(texte), [texte, source, []])
            if all(x[0] != i for x in c[2]):
                c[2].append([i, f"{page_}.html#{bq['id']}"])
        for bq in cours.select('article.chapitre blockquote'):
            citer(bq, 'cours', None)
        for art in dossier.select('article.auteur'):
            for bq in art.select('blockquote'):
                citer(bq, 'auteurs', PHILOSOPHES[MEME_AUTEUR.get(art['id'], art['id'])][0])

        for terme, sens, lien in definitions(n):
            concepts.setdefault((n, cle(terme)), [maj(terme), maj(sens), i, lien.split('/', 1)[1]])
        par_mot = {}
        for terme, sens, lien in definitions(n):
            for x in [terme, *re.split(r' / | et ', terme)]:
                par_mot.setdefault(cle(x), (sens, lien.split('/', 1)[1]))
        mots[n] = {}
        for c in cours.select('article.chapitre'):
            numero, titre = re.match(r'(\d+)\.\s*(.*)', t(c.h3)).groups()
            retenir = c.select_one('.retenir')
            chapitres.append([titre, re.sub(r'^La réponse\.?\s*', '', t(retenir.p)), i, f"cours.html#{c['id']}", int(numero)])
            for h in c.find_all('h4', recursive=False):
                if t(h) not in ('Le problème', 'À retenir'):
                    chapitres.append([t(h), f'Chapitre {numero}. {titre}', i, f"cours.html#{h['id']}", 0])
            mots[n][c['id']] = []
            for mot in mots_du_chapitre(c, n):
                k = cle(mot)
                if (n, k) in GLOSSAIRE:
                    sens, lien = GLOSSAIRE[n, k][1], None
                    concepts.setdefault((n, k), [maj(mot), sens, i, f"cours.html#{c['id']}"])
                elif k in par_mot:
                    sens, lien = par_mot[k]
                else:
                    sans_definition.append((n, c['id'], mot)); continue
                mots[n][c['id']].append([mot, maj(sens)] + ([lien] if lien else []))
        for p in cours.select('#plans .plan'):
            probleme = next((t(x) for x in p.find_all('p', recursive=False) if re.match('Problème', t(x))), '')
            plans.append([t(p.h3), re.sub(r'^Problème\s*:\s*', '', probleme), i, f"cours.html#{p['id']}", 1])
        for li in fiche.select('ul.duels')[1].select('li'):
            if all(simple(x[0]) != simple(t(li.strong)) or x[2] != i for x in plans):
                plans.append([t(li.strong), sans(li, 'strong'), i, f"fiche.html#{li['id']}", 0])
        for li in cours.select('#videos li'):
            videos.append([t(li.a), t(li.span) + ('. ' + t(li.small) if li.small else ''), i, f"cours.html#{li['id']}"])

        textes[n] = passages(cours)
    for o in OEUVRES:
        textes[o] = passages(page(o, 'cours'))

    fiches = croiser.lire()
    for n, liens in croiser.par_chapitre(fiches).items():
        mots[n]['liens'] = liens
    liste_auteurs = [[a, nom, autres, auteurs[a]] for a, (nom, autres) in PHILOSOPHES.items()]
    return {
        'index': {
            'notions': notions, 'auteurs': liste_auteurs,
            'oeuvres': [[titre, PHILOSOPHES[a][0], liens] for (a, _), (titre, liens) in oeuvres.items()],
            'concepts': list(concepts.values()), 'citations': list(citations.values()),
            'chapitres': chapitres, 'plans': plans, 'videos': videos,
            'croisements': [[f['id'], croiser.titre(f), f['question'], [[x['sujet'], x['probleme'], x['annee']] for x in f['sujets']], f['bac']] for f in croiser.ordonner(fiches)],
            'extraits': [[x['id'], x['auteur'], x['titre'], x['theme'][0][0], [NOTIONS.index(n) for n in x['notions']]] for x in bac.lire()],
            'etudes': [oeuvre(o) for o in OEUVRES],
            'reperes': [[x['id'], x['titre'], ' '.join(f'{a} : {b[0].lower()}{b[1:]}' for a, b in x['definitions'])] for x in reperes_bac.tous()],
        }, 'textes': textes, 'mots': mots, 'manquants': sans_definition,
    }

def ecrire(chemin, variable, valeur):
    texte = json.dumps(valeur, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    chemin.write_text(f'// Fabriqué par construire/index.py : ne pas modifier à la main.\nwindow.{variable} = {texte};\n', 'utf8')

if __name__ == '__main__':
    d = fabriquer()
    DONNEES.mkdir(exist_ok=True)
    ecrire(DONNEES / 'index.js', 'INDEX', d['index'])
    ecrire(DONNEES / 'textes.js', 'TEXTES', d['textes'])
    for n in NOTIONS:
        ecrire(RACINE / n / 'mots.js', 'MOTS', d['mots'][n])
    print({k: len(v) for k, v in d['index'].items()}, 'passages', sum(map(len, d['textes'].values())))
    print('mots sans définition :', d['manquants'])
    print('auteurs sans œuvre :', sorted(set(PHILOSOPHES) - {a for a, *_ in [(x[0],) for x in d['index']['auteurs'] if x[3]]}))
