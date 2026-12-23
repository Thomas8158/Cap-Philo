"""Vérifie que chaque page charge les mêmes fichiers communs, dans le bon ordre, et ajoute ceux qui manquent.

À relancer après l'ajout d'une notion ou d'un fichier commun : python3 construire/pages.py
"""
import re
from extraire import RACINE, NOTIONS, OEUVRES

def scripts(notion, page):
    """Ce que chaque page doit charger, en plus de theme.js qui vient en premier et sans attendre."""
    commun = ['../compte.js', '../site.js']
    if page in ('cours', 'cours-allege'):
        return [*commun, 'mots.js', '../lecture.js', '../annotations.js', '../notes.js', '../trous.js', '../ecoute.js', *(['../oeuvre.js'] if notion in OEUVRES else [])]
    if page == 'auteurs':
        return [*commun, '../lecture.js', '../annotations.js', '../notes.js', '../trous.js', '../ecoute.js']
    if page == 'fiche':
        return [*commun, '../annotations.js', '../notes.js', '../trous.js', '../ecoute.js']
    if page == 'entrainement':
        return [*commun, 'donnees.js', '../memoire.js', '../cartes.js', '../jeux.js']
    return [*commun, '../carte.js']

def ranger(source, voulus):
    presents = re.findall(r'<script src="([^"]+)" defer></script>\n', source)
    if presents == voulus:
        return source
    autres = [s for s in presents if s not in voulus]
    assert not autres, autres
    source = re.sub(r'<script src="[^"]+" defer></script>\n', '', source)
    # compte.js et site.js juste après theme.js, le reste en fin de <head>.
    ligne = lambda s: f'<script src="{s}" defer></script>\n'
    tete = [s for s in voulus if re.search(r'(compte|site)\.js$', s)]
    source = re.sub(r'(<script src="[^"]*theme\.js"></script>\n)', lambda m: m[1] + ''.join(map(ligne, tete)), source, count=1)
    return source.replace('</head>', ''.join(ligne(s) for s in voulus if s not in tete) + '</head>', 1)

if __name__ == '__main__':
    n_pages = 0
    cibles = [(RACINE / n / f'{p}.html', scripts(n, p)) for n in NOTIONS for p in ('cours', 'cours-allege', 'auteurs', 'fiche', 'carte')]
    cibles += [(RACINE / o / f'{p}.html', scripts(o, p)) for o in OEUVRES for p in ('cours', 'carte')]
    cibles.append((RACINE / 'construire' / 'entrainement.modele.html', scripts('', 'entrainement')))
    for f, voulus in cibles:
        avant = f.read_text('utf8')
        apres = ranger(avant, voulus)
        if apres != avant:
            f.write_text(apres, 'utf8'); n_pages += 1
    print(n_pages, 'pages mises à jour')
