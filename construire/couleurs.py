"""Donne aux étiquettes (« Sa thèse », « Citations », « Limite »…) la même couleur dans toutes les notions.

Jaune : l'idée. Bleu : la citation ou la référence. Vert : l'exemple. Rose : le problème ou l'objection.
À relancer après l'ajout d'une notion ou d'un auteur : python3 construire/couleurs.py
"""
import re
from extraire import RACINE, NOTIONS

COULEURS = {
    'idee': ['Sa thèse', 'Son raisonnement', 'Argument', 'Idée', 'Définitions', 'Annonce du plan'],
    'citation': ['Citations', 'Citation', 'Œuvres et passages', 'Œuvre', 'Référence'],
    'exemple': ['Exemples', 'Exemple', 'Accroche'],
    'probleme': ['Le problème', 'Problématique', 'Paradoxe', 'Objections et réponses', 'Limite', 'Retour au sujet'],
}
COLONNES = {'Thèse et argument principal': 'idee', 'À citer': 'citation', 'À discuter': 'probleme'}
LEGENDE = ('<p class="legende-reperes">Les mêmes couleurs partout sur le site : <span class="repere r-idee">l’idée</span> '
           '<span class="repere r-citation">la citation ou la référence</span> <span class="repere r-exemple">l’exemple</span> '
           '<span class="repere r-probleme">le problème ou l’objection</span></p>\n')

for n in NOTIONS:
    for page in ('cours', 'cours-allege', 'auteurs', 'fiche'):
        f = RACINE / n / f'{page}.html'
        s = avant = f.read_text('utf8')
        for couleur, noms in COULEURS.items():
            for nom in noms:
                s = re.sub(rf'<(dt|h4)>{nom}</\1>', rf'<\1><span class="repere r-{couleur}">{nom}</span></\1>', s)
        for nom, couleur in COLONNES.items():
            s = s.replace(f'<th scope="col">{nom}</th>', f'<th scope="col"><span class="repere r-{couleur}">{nom}</span></th>')
        if 'legende-reperes' not in s:
            if page == 'auteurs':
                s, k = re.subn(r'(<section id="mode-emploi">.*?)(</section>)', lambda m: m[1] + LEGENDE + m[2], s, count=1, flags=re.S)
                s = s.replace('<mark>surlignées</mark>', '<mark class="r-citation">surlignées</mark>', 1)
            elif page == 'cours':
                s, k = re.subn(r'(<section id="redaction">.*?)(<h3>)', lambda m: m[1] + LEGENDE + m[2], s, count=1, flags=re.S)
            else:
                k = 1
            assert k == 1, f
        if s != avant:
            f.write_text(s, 'utf8')
