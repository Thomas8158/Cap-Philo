"""Fabrique donnees/textes-bac.js, les textes de l'atelier d'explication, à partir de construire/textes-bac.txt.

Relancer après toute modification de textes-bac.txt : python3 construire/bac.py
"""
import html
import json
import re
from extraire import RACINE, NOTIONS
from croiser import joli, PHILOSOPHES

SOURCE = RACINE / 'construire' / 'textes-bac.txt'
SORTIE = RACINE / 'donnees' / 'textes-bac.js'

def lire():
    textes, x = [], None
    for l in SOURCE.read_text('utf8').splitlines():
        if not l.strip() or l[0] == '#':
            continue
        if l.startswith('== '):
            x = {'id': l[3:].strip(), 'phrases': [], 'mouvements': [], 'mots': [], 'contresens': [], 'discuter': [], 'theme': [], 'these': [], 'probleme': [], 'expl': []}
            x['philosophe'] = x['id'] if x['id'] in PHILOSOPHES else x['id'].rpartition('-')[0]  # kant-devoir : un autre texte de Kant
            assert x['philosophe'] in PHILOSOPHES and x['id'] not in {y['id'] for y in textes}, l
            x['auteur'] = PHILOSOPHES[x['philosophe']][0]
            textes.append(x)
        elif m := re.match(r'(\d)> (.+)', l):
            x['phrases'].append([int(m[1]), m[2]])
        elif m := re.match(r'(theme|these|probleme|expl)([+-]) (.+)', l):
            texte, _, pourquoi = m[3].partition(' => ')
            assert (m[2] == '-') == bool(pourquoi), l
            x[m[1]].append([texte, pourquoi])
        else:
            cle, valeur = re.match(r'(\w+): (.+)', l).groups()
            if cle == 'mvt':
                x['mouvements'].append(valeur.split(' | ')); assert len(x['mouvements'][-1]) == 3, l
            elif cle in ('mot', 'contresens'):
                a, b = valeur.split(' = ' if cle == 'mot' else ' => ')
                x['mots' if cle == 'mot' else cle].append([a, b])
            elif cle == 'discuter':
                x[cle].append(valeur)
            elif cle == 'redige':
                k, texte = valeur.split(' | '); x[cle] = [int(k), texte]
            elif cle == 'source':
                x[cle] = valeur.split(' | ')
            elif cle == 'notions':
                x[cle] = valeur.split(); assert set(x[cle]) <= set(NOTIONS), l
            else:
                x[cle] = valeur
    for x in textes:
        entier = ' '.join(p for _, p in x['phrases'])
        numeros = [k for k, _ in x['phrases']]
        assert numeros == sorted(numeros) and set(numeros) == set(range(1, len(x['mouvements']) + 1)), x['id']
        for cle in ('theme', 'these', 'probleme', 'expl'):  # la bonne réponse d'abord, puis deux fausses pistes
            assert [bool(p) for _, p in x[cle]] == [False, True, True], (x['id'], cle)
        assert x['phrase'][1:].rstrip('.') in entier, (x['id'], x['phrase'])
        for mot, _ in x['mots']:
            assert mot in entier or mot in x['titre'], (x['id'], mot)
    assert {n for x in textes for n in x['notions'][:1]} == set(NOTIONS), 'une notion n’a pas de texte'
    return textes

def beau(v):
    """Les espaces insécables ; le texte est posé tel quel par le navigateur, sans HTML."""
    return html.unescape(joli(v)) if isinstance(v, str) and not v.startswith('https:') else [beau(y) for y in v] if isinstance(v, list) else v

def fabriquer():
    propres = [{k: v if k in ('id', 'philosophe', 'cours', 'notions') else beau(v) for k, v in x.items()} for x in lire()]
    texte = json.dumps(propres, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return {SORTIE: f'// Fabriqué par construire/bac.py : ne pas modifier à la main.\nwindow.TEXTES_BAC = {texte};\n'}

if __name__ == '__main__':
    for chemin, texte in fabriquer().items():
        chemin.write_text(texte, 'utf8')
    print(len(lire()), 'textes')
