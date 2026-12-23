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

for n in NOTIONS:
    d, _ = extraire(n)
    d |= questions(n)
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
