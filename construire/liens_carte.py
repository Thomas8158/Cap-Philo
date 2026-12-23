"""Ajoute à chaque case d'une carte mentale le lien vers le passage du cours qui l'explique."""
import difflib
import re
from extraire import RACINE, NOTIONS, page, t

def simple(s):
    return re.sub(r'[^a-zà-ÿœ ]', ' ', s.lower().replace('’', ' ')).split()

for n in NOTIONS:
    f = RACINE / n / 'cours.html'
    s, i = f.read_text('utf8'), iter(range(1, 9))
    s = re.sub(r'<article class="plan">', lambda m: f'<article class="plan" id="plan-{next(i)}">', s)
    f.write_text(s, 'utf8')
    cours, auteurs = page(n, 'cours'), page(n, 'auteurs')
    parties = [(p['id'], ' '.join(' '.join(simple(t(g))) for g in p.select('strong')), ' '.join(simple(t(p)))) for p in cours.select('#ouverture, article.chapitre, [id^=avec-]')]
    ids = {t(a.h3): a['id'] for a in auteurs.select('article.auteur')}
    titres_plans = {' '.join(simple(t(p.h3))): p['id'] for p in cours.select('.plan')}
    familles = {tuple(simple(t(e if e.name == 'h3' else e.find(['h3', 'h2'])))): e['id'] for e in cours.select('[id^=avec-]')}

    def cible(branche, titre, corps):
        court = re.sub(r'\s*<small>.*', '', titre)
        if 'b-pb' in branche:
            ch = re.search(r'ch\.\s*(\d)', titre)
            return f'cours.html#ch{ch[1]}', 'Lire dans le cours'
        if 'b-plan' in branche:
            proche = difflib.get_close_matches(' '.join(simple(court)), titres_plans, 1, .5)
            return 'cours.html#' + (titres_plans[proche[0]] if proche else 'plans'), 'Voir le plan détaillé'
        if 'b-fam' in branche:
            cle = simple(court)[-1]
            return next((f'cours.html#{i}' for k, i in familles.items() if any(m.startswith(cle[:6]) for m in k)), 'cours.html#famille'), 'Lire dans le cours'
        if 'b-lien' in branche:
            for nom in court.split(' / '):
                for k, i in ids.items():
                    if nom in k: return f'auteurs.html#{i}', 'Voir la fiche de ' + k
            return 'auteurs.html#comparer', 'Voir la comparaison'
        if 'b-def' in branche:
            termes = [' '.join(simple(x)) for x in re.split(r' et | ou |, | / ', court)]
            mots = [re.sub(r'^(l|le|la|les|un|une) ', '', x) for x in termes]
            for ou in (1, 2):
                for p in parties:
                    if all(m in p[ou] for m in mots): return f'cours.html#{p[0]}', 'Lire dans le cours'
            for p in parties:
                if mots[0] in p[1]: return f'cours.html#{p[0]}', 'Lire dans le cours'
            return 'cours.html#ouverture', 'Lire dans le cours'
        i = next((i for nom in re.split(r', | et ', court) for k, i in ids.items() if nom == k or nom in k.split() or k.endswith(' ' + nom)), None)
        return (f'auteurs.html#{i}', 'Voir sa fiche') if i else ('auteurs.html#complementaires', 'Voir leurs fiches')

    f = RACINE / n / 'carte.html'
    s = re.sub(r'\n?\s*<a class="extrait"[^>]*>[^<]*</a>', '', f.read_text('utf8'))
    sortie, branche = [], ''
    for bout in re.split(r'(<section class="branche[^>]*>|<details>.*?</details>)', s, flags=re.S):
        if bout.startswith('<section'): branche = bout
        if bout.startswith('<details'):
            titre = re.search(r'<summary>(.*?)</summary>', bout, re.S)[1].strip()
            url, texte = cible(branche, titre, bout)
            p, a = url.split('#')
            assert page(n, p[:-5]).find(id=a), (n, url)
            print(n, '|', re.sub('<.*', '', titre), '->', url)
            bout = bout[:-len('</details>')] + f'<a class="extrait" href="{url}">{texte}</a></details>'
        sortie.append(bout)
    f.write_text(''.join(sortie), 'utf8')
