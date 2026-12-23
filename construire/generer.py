"""Fabrique, pour chaque notion, donnees.js et entrainement.html.

À relancer après une correction du cours, des auteurs, de la fiche ou des questions :
    python3 construire/generer.py
"""
import html
import json
import re
from extraire import RACINE, NOTIONS, extraire

QUESTIONS = RACINE / 'construire' / 'questions'
MODELE = (RACINE / 'construire' / 'entrainement.modele.html').read_text('utf8')

def typo(s):
    s = s.strip().replace("'", '’')
    s = re.sub(r'«[ \u00a0\u202f]?', '«\u00a0', s)
    return re.sub(r'[ \u202f]([»?!:;])', '\u00a0\\1', s)

def partout(x):
    """Applique la typographie française à tous les textes, sans toucher aux clés."""
    if isinstance(x, str): return typo(x)
    if isinstance(x, (list, tuple)): return [partout(y) for y in x]
    if isinstance(x, dict): return {k: partout(v) for k, v in x.items()}
    return x

def questions(notion):
    d = {'vraiFaux': [], 'repliques': [], 'ateliers': []}
    for ligne in (QUESTIONS / f'{notion}.txt').read_text('utf8').splitlines():
        if not ligne or ligne[0] == '#':
            continue
        c = [typo(x) for x in ligne.split('|')]
        if ligne[0] in 'VFP':
            d['vraiFaux'].append({'texte': c[1], 'vrai': ligne[0] == 'V', 'piege': ligne[0] == 'P', 'pourquoi': c[2]})
        elif ligne[0] == '>':
            d['repliques'].append({'de': c[0][1:].strip(), 'argument': c[1], 'a': c[2], 'reponse': c[3]})
        elif ligne[0] == '?':
            leurres = [[typo(y) for y in x.split('=>')] for x in ligne.split('|')[2:]]
            d['ateliers'].append({'intuitions': [c[0][1:].strip(), c[1]], 'leurres': leurres})
    return d

def memoriser():
    """Textes à trous et copies à corriger, écrits dans memoriser.txt."""
    tout, x = {}, None
    for ligne in (RACINE / 'construire' / 'memoriser.txt').read_text('utf8').splitlines():
        if not ligne.strip() or ligne[0] == '#':
            continue
        if ligne.startswith('== '):
            x = tout[ligne[3:].strip()] = {'trous': {}, 'copie': {'sujet': '', 'phrases': []}}
        elif ligne[0] == '~':
            ch, *mots = [y.strip() for y in ligne[1:].split('|')]
            x['trous'][f'ch{ch}'] = mots
        elif ligne[0] == '!':
            x['copie']['sujet'] = ligne[1:].strip()
        elif ligne[0] in '+-':
            texte, _, pourquoi = ligne[1:].partition('=>')
            assert (ligne[0] == '-') == bool(pourquoi), ligne
            x['copie']['phrases'].append([texte.strip(), pourquoi.strip()])
        else:
            raise ValueError(ligne)
    return tout

def trouer(d, trous):
    """Deux textes par notion : la réponse des chapitres 1 à 4, puis 5 à 8, avec les mots cachés entre crochets."""
    textes = []
    for moitie in (d['chapitres'][:4], d['chapitres'][4:]):
        entier = ' '.join(c['reponse'] for c in moitie)
        assert len({m.lower() for c in moitie for m in trous[c['id']]}) == sum(len(trous[c['id']]) for c in moitie), d['notion']
        morceaux = []
        for c in moitie:
            for mot in trous[c['id']]:
                seul = rf'(?<!\w){re.escape(mot)}(?!\w)'
                assert len(re.findall(seul, entier, re.I)) == 1 and re.search(seul, c['reponse']), (d['notion'], c['id'], mot)
            assert '[' not in c['reponse'], c
            motif = '|'.join(rf'(?<!\w){re.escape(m)}(?!\w)' for m in trous[c['id']])
            morceaux.append([c['id'], re.sub(f'({motif})', r'[\1]', c['reponse'])])
        textes.append(morceaux)
    return textes

def duel(paire):
    """« Question ? Réponse de l'un. Réponse de l'autre. »"""
    noms, texte = paire
    q, _, reste = texte.partition('?')
    phrases = re.findall(r'.+?[.!?](?=\s+[A-ZÀÉÊÎÔ«]|$)', reste.strip())
    r = {'noms': [n.strip() for n in noms.split(' / ')], 'question': q.strip() + ' ?'}
    if len(phrases) == 2 and len(r['noms']) == 2:
        r['reponses'] = phrases
    else:
        r['texte'] = reste.strip()
    return r

MEMOIRE = memoriser()
for n in NOTIONS:
    d, _ = extraire(n)
    d |= questions(n)
    d['trous'] = trouer(d, MEMOIRE[n]['trous'])
    d['copie'] = MEMOIRE[n]['copie']
    assert sum(bool(p) for _, p in d['copie']['phrases']) == 4 and len(d['copie']['phrases']) == 8, n
    assert len(d['ateliers']) == len(d['plans']) == 4, n
    assert all(p['probleme'] and p['reponse'] for p in d['plans']), (n, [p['sujet'] for p in d['plans'] if not (p['probleme'] and p['reponse'])])
    d['duels'] = [duel(x) for x in d['duels']]
    for x in d['duels']:
        if 'texte' in x:
            print('duel sans deux réponses :', n, x)
    (RACINE / n / 'donnees.js').write_text('// Fabriqué par construire/generer.py : ne pas modifier à la main.\nwindow.NOTION = '
        + json.dumps(partout(d), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n', 'utf8')
    (RACINE / n / 'entrainement.html').write_text(MODELE.replace('{{nom}}', html.escape(d['nom'], quote=False)), 'utf8')
    for page in ('cours', 'cours-allege', 'auteurs', 'fiche', 'carte'):
        f = RACINE / n / f'{page}.html'
        s = f.read_text('utf8')
        if 'entrainement.html"' not in s:
            s, k = re.subn(r'(    <a href="carte\.html"[^>]*>Carte mentale</a>\n)', r'\1    <a href="entrainement.html">S’entraîner</a>\n', s)
            assert k == 1, f
            f.write_text(s, 'utf8')
