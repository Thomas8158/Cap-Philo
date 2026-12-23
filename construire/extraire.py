"""Lit les pages d'une notion et en tire les données des exercices (rien n'est inventé ici)."""
import re
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString

RACINE = Path(__file__).resolve().parent.parent
NOTIONS = sorted(p.parent.name for p in RACINE.glob('*/fiche.html'))
OEUVRES = ['machiavel']  # une œuvre étudiée : son dossier contient cours.html, carte.html et mots.js, écrits à la main

def page(notion, nom):
    return BeautifulSoup((RACINE / notion / f'{nom}.html').read_text('utf8'), 'html.parser')

def t(noeud):
    """Texte d'un élément, espaces normaux réduits, espaces insécables gardées."""
    if noeud is None:
        return ''
    return re.sub(r'[ \n\t\r]+', ' ', noeud.get_text()).strip()

def sans(noeud, *selecteurs):
    copie = BeautifulSoup(str(noeud), 'html.parser')
    for s in selecteurs:
        for e in copie.select(s):
            e.extract()
    return t(copie)

def plans(cours):
    sortie = []
    for i, p in enumerate(cours.select('#plans .plan'), 1):
        ps = [x for x in p.find_all('p', recursive=False)]
        def debut(mot):
            for x in ps:
                m = re.match(rf'(?:Le |La )?{mot}\s*:\s*(.*)', t(x), re.I)
                if m:
                    return m[1]
            return ''
        parties = []
        for li in p.select('ol.parties > li'):
            parties.append({'titre': t(li.find('strong')), 'arguments': [
                {'idee': sans(a, 'em'), 'appui': ' '.join(t(e) for e in a.find_all('em', recursive=False))} for a in li.select('ol > li')]})
        sortie.append({'id': f'plan-{i}', 'sujet': t(p.h3), 'probleme': debut('Problème'), 'parties': parties, 'reponse': debut('Réponse')})
    return sortie

def redaction(cours):
    s = cours.select_one('#redaction')
    morceaux = []
    for dl in s.select('dl'):
        morceaux.append([[t(a), t(b)] for a, b in zip(dl.find_all('dt', recursive=False), dl.find_all('dd', recursive=False))])
    return {'sujet': t(s.p.strong), 'introduction': morceaux[0], 'paragraphe': morceaux[1],
            'titreParagraphe': t(s.select('h3')[1])}

def these_argument(td):
    brut, reste = t(td.b), sans(td, 'b')
    these = brut.rstrip('. ,')
    m = re.match(r'[,:;a-zà-ÿ]', reste)  # la phrase en gras continue après le gras
    if m:
        debut, _, reste = reste.partition('. ')
        these += ('' if m[0] in ',:;' else ', ' if ',' in brut[-2:] else ' ') + (' ' if m[0] in ':;' else '') + debut.rstrip('.')
    return {'these': these + '.', 'argument': reste}

def auteurs(notion):
    a, f = page(notion, 'auteurs'), page(notion, 'fiche')
    legende = {c: t(s) for s in f.select('.legende .pos') for c in s['class'] if c != 'pos'}
    fiches = {}
    for tr in f.select('.incontournables tbody tr'):
        th = tr.th
        nom = sans(th, 'cite')
        tds = tr.find_all('td')
        fiches[nom] = {'oeuvre': t(th.cite), 'position': tr['class'][0], **these_argument(tds[0]), 'citation': t(tds[1]), 'limite': t(tds[2])}
    sortie = []
    for art in a.select('article.auteur'):
        nom = t(art.h3)
        d = {t(dt): dd for dt, dd in zip(art.select('dl > dt'), art.select('dl > dd'))}
        def prem(*cles):
            for c in cles:
                if c in d:
                    return d[c]
        cit = prem('Citations', 'Citation')
        bq = cit and (cit.select_one('blockquote.cle') or cit.select_one('blockquote'))
        lim = prem('Objections et réponses', 'Limite', 'Limites', 'Objection')
        court = next((k for k in fiches if k == nom or nom.endswith(' ' + k) or k.endswith(' ' + nom) or k in nom.split()), None)
        e = {'id': art['id'], 'nom': nom, 'position': next(c for c in art['class'] if c != 'auteur'),
             'these': t(art.select_one('.these')), 'probleme': t(prem('Le problème')),
             'citation': ('« ' + t(bq.q) + ' »') if bq and bq.q else '', 'source': t(bq.footer) if bq and bq.footer else '',
             'limite': t(lim.li if lim is not None and lim.li else lim), 'argument': t(prem('Argument'))}
        if court:
            e['fiche'] = fiches.pop(court) | {'nom': court}
        sortie.append(e)
    return sortie, legende, fiches

def tableaux(notion):
    sortie = []
    for s in page(notion, 'auteurs').select('main > section'):
        for table in s.select('table.comparer'):
            sortie.append({'titre': t(s.h2), 'colonnes': [t(x) for x in table.select('thead th')],
                           'lignes': [[t(tr.th)] + [t(td) for td in tr.find_all('td')] for tr in table.select('tbody tr')]})
    return sortie

def extraire(notion):
    f, c, k = page(notion, 'fiche'), page(notion, 'cours'), page(notion, 'carte')
    def paire(li):
        return [t(li.strong), sans(li, 'strong')]
    duels, sujets = [[paire(li) for li in ul.select('li')] for ul in f.select('ul.duels')]
    tests = []
    for art in c.select('article.chapitre'):
        for d in art.select('.retenir details'):
            tests.append({'q': t(d.summary), 'r': sans(d, 'summary'), 'chapitre': art['id']})
    chapitres = []
    for art in c.select('article.chapitre'):
        r = art.select_one('.retenir')
        if r:
            chapitres.append({'id': art['id'], 'titre': re.sub(r'^\d+\.\s*', '', t(art.h3)), 'reponse': re.sub(r'^La réponse\.?\s*', '', t(r.p)),
                              'points': [t(li) for li in (r.ul.select('li') if r.ul else [])]})
    aut, legende, restes = auteurs(notion)
    return {
        'notion': notion, 'nom': t(f.h1),
        'definition': re.sub(r'^Définition\.\s*', '', t(f.select('.tete .definition')[0])),
        'probleme': re.sub(r'^Problème central\.\s*', '', t(f.select('.tete .definition')[1])),
        'distinctions': [paire(li) for li in f.select('.paires li')],
        'definitions': [[t(d.summary), sans(d, 'summary', '.extrait')] for d in k.select('.b-def details')],
        'auteurs': aut, 'legende': legende, 'duels': duels, 'sujets': sujets,
        'pieges': [t(li) for li in f.select('ul.pieges')[0].select('li')],
        'erreurs': [[t(a), t(b)] for a, b in zip(c.select('#erreurs dt'), c.select('#erreurs dd'))],
        'plans': plans(c), 'redaction': redaction(c), 'tests': tests, 'chapitres': chapitres,
        'tableaux': tableaux(notion),
    }, restes

if __name__ == '__main__':
    for n in NOTIONS:
        d, restes = extraire(n)
        print(n, {k: len(v) if isinstance(v, (list, dict)) else 'ok' if v else 'VIDE' for k, v in d.items()}, 'restes', list(restes))
        for a in d['auteurs']:
            manque = [k for k in ('these', 'citation', 'limite') if not a[k]] + ([] if a['probleme'] or a['argument'] else ['pb/arg'])
            if manque: print('   ', a['nom'], manque)
        print('   intro', [x[0] for x in d['redaction']['introduction']], 'par', [x[0] for x in d['redaction']['paragraphe']], 'plans', [[len(p['arguments']) for p in x['parties']] for x in d['plans']])
