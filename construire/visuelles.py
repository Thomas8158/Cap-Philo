"""Fabrique les fiches visuelles : fiches/<notion>.pdf, leur aperçu fiches/<notion>.webp, et leur place dans <notion>/fiche.html.

Le texte est dans visuelles.txt. Demande Node et Playwright (pour le PDF) et Pillow (pour l'aperçu).
python3 construire/visuelles.py            les 17 notions
python3 construire/visuelles.py verite art  seulement celles-là
"""
import html, pathlib, re, subprocess, sys, tempfile

RACINE = pathlib.Path(__file__).parent.parent
ICI = RACINE / 'construire'
DEBUT, FIN = '<!-- fiche visuelle : visuelles.py -->', '<!-- fin de la fiche visuelle -->'
NOMS = dict(re.findall(r'class="vers-cours" href="(\w+)/cours\.html">.*?</svg>(.*?)</a>', (RACINE / 'index.html').read_text()))


def lire():
    notions, n = {}, None
    for l in (ICI / 'visuelles.txt').read_text().splitlines():
        if not l or l.startswith('#'): continue
        signe, reste = l.split(' ', 1)
        if signe == '==':
            nom, couleur = reste.split(' | ')
            n = notions[nom] = {'couleur': couleur, 'depart': [], 'idees': []}
        elif signe == '>': n['depart'].append(reste)
        elif signe == '+': n['idees'].append((reste, []))
        elif signe == '-': n['idees'][-1][1].append(reste)
        elif signe == 'mots:': n['mots'] = reste.split(', ')
    return notions


def riche(t):
    t = re.sub(r' ([?!:;»])', '\u00a0\\1', t).replace('« ', '«\u00a0')
    t = re.sub(r'\*(.+?)\*', r'<b>\1</b>', html.escape(t, quote=False))
    return re.sub(r'_(.+?)_', r'<mark>\1</mark>', t)


def icone(notion):
    accueil = (RACINE / 'index.html').read_text()
    svg = re.search(rf'href="{notion}/cours\.html">(<svg.*?</svg>)', accueil).group(1)
    if '#temple' in svg:
        dessin = re.search(r'<symbol id="temple"[^>]*>(.*?)</symbol>', accueil, re.S).group(1)
        svg = svg.replace('<use href="#temple"/>', dessin).replace('<svg ', '<svg viewBox="0 0 48 48" ', 1)
    return svg


def page(notion, d):
    nom = NOMS[notion]
    polices = ''.join(f"@font-face{{font-family:{p};src:url({(ICI / 'polices' / (p + f)).as_uri()});font-weight:200 900;unicode-range:{u}}}"
                      for p in ('caveat', 'nunito', 'montserrat')
                      for f, u in (('-ext.woff2', 'U+100-2FF'), ('.woff2', 'U+0-FF,U+152-153,U+2000-206F,U+20AC,U+2212')))
    boites = [f'<section class="idee"><h2><i>{i}</i>{riche(t)}</h2><ul>{"".join(f"<li>{riche(p)}</li>" for p in ps)}</ul></section>' for i, (t, ps) in enumerate(d['idees'], 1)]
    centre = '<br>'.join(nom.split(' ', 1))
    return f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>{nom} : la fiche visuelle – Bac Philo</title>
<style>{polices}:root{{--c:{d['couleur']}}}{(ICI / 'visuelles.css').read_text()}</style></head><body>
<header><div class="vignette">{icone(notion)}<span>Bac Philo</span></div>
<div><p class="sur">L’essentiel<br>de la notion</p><h1>{nom}</h1></div><p class="etiquette">Fiche<br><small>visuelle</small></p></header>
<section class="depart"><h2>L’idée de départ</h2>{''.join(f'<p>{riche(p)}</p>' for p in d['depart'])}</section>
<h2 class="bandeau"><span>Six idées à retenir</span></h2>
<main><svg aria-hidden="true"></svg><div class="cote">{''.join(boites[:3])}</div><p class="centre">{centre}</p><div class="cote">{''.join(boites[3:])}</div></main>
<footer><h2>Ces mots l’annoncent dans un sujet</h2><p>{' '.join(f'<span>{html.escape(m)}</span>' for m in d['mots'])}</p></footer>
</body></html>'''


def controler(notion, d):
    """Une citation d'auteur doit être dans les pages de la notion, où elle a été vérifiée avec sa source."""
    lisse = lambda s: re.sub(r'\s+', ' ', re.sub(r'[*_]', '', html.unescape(re.sub(r'<[^>]+>', '', s)))).replace('\'', '’').lower()
    pages = lisse(' '.join((RACINE / notion / f'{p}.html').read_text() for p in ('cours', 'cours-allege', 'auteurs', 'fiche', 'carte')))
    for _, phrases in d['idees']:
        for p in phrases:
            for c in re.findall(r'« (.+?) »', p):
                if re.search(r'\*.*«', p) and lisse(c).rstrip('. ') not in pages: sys.exit(f'{notion} : citation absente des pages, « {c} »')


def bloc(notion):
    nom = NOMS[notion]
    return f'''{DEBUT}
<section class="visuelle">
  <a href="../fiches/{notion}.pdf"><img src="../fiches/{notion}.webp" width="900" height="1273" alt="Aperçu de la fiche visuelle : {nom.lower() if nom != 'L’État' else nom}, six idées autour de la notion" loading="lazy"></a>
  <div>
    <h2>La fiche visuelle</h2>
    <p id="visuelle-quoi">Une page à garder sur ton téléphone ou à imprimer : l’idée de départ, six idées à retenir et les mots qui annoncent la notion dans un sujet.</p>
    <p id="visuelle-ouvrir"><a class="bouton" href="../fiches/{notion}.pdf">Ouvrir la fiche en PDF</a></p>
  </div>
</section>
{FIN}
'''


def main():
    notions = lire()
    choix = sys.argv[1:] or list(notions)
    for n in choix: controler(n, notions[n])
    (RACINE / 'fiches').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        t = pathlib.Path(t)
        for n in choix: (t / f'{n}.html').write_text(page(n, notions[n]))
        subprocess.run(['node', str(ICI / 'visuelles.js'), str(t), str(RACINE / 'fiches'), *choix], check=True)
        from PIL import Image
        for n in choix: Image.open(t / f'{n}.png').convert('RGB').resize((900, 1273), Image.LANCZOS).save(RACINE / 'fiches' / f'{n}.webp', quality=82)
    for n in choix:
        f = RACINE / n / 'fiche.html'
        s = re.sub(re.escape(DEBUT) + '.*?' + re.escape(FIN) + r'\n\n?', '', f.read_text(), flags=re.S)
        f.write_text(s.replace('<div class="tete">', bloc(n) + '\n<div class="tete">', 1))


if __name__ == '__main__': main()
