"""Donne un repère stable (id="p-xxxxx") à chaque passage des cours, des auteurs et des fiches.

Les notes, la recherche et la reprise de lecture mènent à ces repères. Une fois écrit dans la page, un repère
ne change plus, même si le passage est corrigé ou déplacé : le script ne fait qu'en donner aux passages qui
n'en ont pas. Ne jamais les modifier ni les recopier à la main.
À relancer après l'ajout d'un passage : python3 construire/reperes.py
"""
import hashlib
import re
from html.parser import HTMLParser
from extraire import RACINE, NOTIONS, OEUVRES

PAGES = ('cours', 'cours-allege', 'auteurs', 'fiche')
BALISES = {'p', 'li', 'dd', 'h4', 'blockquote', 'tr', 'details'}
VIDES = {'br', 'img', 'meta', 'link', 'input', 'hr', 'wbr', 'col', 'source'}

class Lecteur(HTMLParser):
    """Relève la position des balises, sans réécrire la page : le reste du fichier n'est jamais touché."""
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.debuts = [0] + [m.end() for m in re.finditer('\n', source)]
        self.pile, self.ids, self.sans = [], [], []
        self.feed(source)

    def handle_starttag(self, nom, attributs):
        d = dict(attributs)
        if 'id' in d:
            self.ids.append(d['id'])
        ligne, colonne = self.getpos()
        element = {'nom': nom, 'classe': d.get('class') or '', 'position': self.debuts[ligne - 1] + colonne + 1 + len(nom), 'id': d.get('id'), 'texte': []}
        if nom not in VIDES:
            self.pile.append(element)

    def handle_data(self, texte):
        for e in self.pile:
            e['texte'].append(texte)

    def handle_endtag(self, nom):
        while self.pile:
            e = self.pile.pop()
            dans = [x['nom'] for x in self.pile]
            if e['nom'] in BALISES and not e['id'] and 'main' in dans and 'thead' not in dans and not (e['nom'] == 'p' and re.search(r'\b(versions|etapes)\b', e['classe'])):
                self.sans.append(e)
            if e['nom'] == nom:
                break

def numeroter(source):
    page = Lecteur(source)
    pris = set(page.ids)
    assert len(pris) == len(page.ids), 'repère en double : ' + str([i for i in page.ids if page.ids.count(i) > 1][:3])
    ajouts = []
    for e in sorted(page.sans, key=lambda e: e['position']):
        texte = re.sub(r'\s+', ' ', ''.join(e['texte'])).strip()
        if not texte:
            continue
        n = 0
        while True:
            code = int(hashlib.sha1(f"{e['nom']}|{texte}|{n}".encode()).hexdigest(), 16)
            repere = 'p-' + ''.join('0123456789abcdefghijkmnpqrstuvwxyz'[code // 34 ** i % 34] for i in range(5))
            if repere not in pris:
                break
            n += 1
        pris.add(repere)
        ajouts.append((e['position'], f' id="{repere}"'))
    for position, texte in reversed(ajouts):
        source = source[:position] + texte + source[position:]
    return source, len(ajouts)

if __name__ == '__main__':
    total = 0
    for n, p in [(n, p) for n in NOTIONS for p in PAGES] + [(o, 'cours') for o in OEUVRES]:
        f = RACINE / n / f'{p}.html'
        avant = f.read_text('utf8')
        apres, k = numeroter(avant)
        if k:
            f.write_text(apres, 'utf8')
        total += k
    print(total, 'nouveaux repères')
