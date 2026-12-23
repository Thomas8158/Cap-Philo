"""Fabrique donnees/suivi.js : tout ce que l'élève peut travailler, pour mesurer ses progrès dans « Mon espace ».

Les cartes portent les mêmes numéros que dans cartes.js. Relancer après generer.py, croiser.py et bac.py : python3 construire/suivi.py
"""
import json
import re
from extraire import RACINE, NOTIONS
import bac
import croiser
import reperes_bac

SORTIE = RACINE / 'donnees' / 'suivi.js'

def cartes(d):
    """Les flashcards d'une notion : { numéro: [ce qui est demandé, où le relire] }. Même règle que paquet() dans cartes.js."""
    s = {'n0': [f"Définir {d['nom'][0].lower() + d['nom'][1:]}", 'cours.html']}
    s |= {f'q{i}': [x['q'], f"cours.html#{x['chapitre']}"] for i, x in enumerate(d['tests'])}
    for a in d['auteurs']:
        fiche = a.get('fiche') or {}
        citation = a['citation'] or (fiche.get('citation', '') if '«' in fiche.get('citation', '') and re.search(r'^[«A-Z].*[»”)]', fiche['citation']) else '')
        if citation:
            s[f"c-{a['id']}"] = [f"{citation} ({a['nom']})", f"auteurs.html#{a['id']}"]
        if fiche:
            s[f"a-{a['id']}"] = [f"La thèse de {fiche['nom']}", f"auteurs.html#{a['id']}"]
    s.update({f'd{i}': [t, 'fiche.html'] for i, (t, _) in enumerate(d['distinctions'])})
    return s

def fabriquer():
    notions = {}
    for n in NOTIONS:
        source = (RACINE / n / 'donnees.js').read_text('utf8')
        d = json.loads(source[source.index('= ') + 2:source.rindex(';')])
        notions[n] = {'chapitres': [[c['id'], c['titre']] for c in d['chapitres']], 'cartes': cartes(d)}
    x = {'notions': notions, 'croisements': [[f['id'], f['a'], f['b']] for f in croiser.donnees(croiser.lire())['croisements']],
         'textes': [[t['id'], t['auteur'], t['titre'], t['notions']] for t in bac.lire()],
         'reperes': [[r['id'], r['titre'], r['notions']] for r in reperes_bac.tous()]}
    return {SORTIE: '// Fabriqué par construire/suivi.py : ne pas modifier à la main.\nwindow.SUIVI = ' + json.dumps(x, ensure_ascii=False, separators=(',', ':')) + ';\n'}

if __name__ == '__main__':
    for chemin, contenu in fabriquer().items():
        chemin.write_text(contenu, 'utf8'); print(chemin.relative_to(RACINE), len(contenu.encode()) // 1024, 'Ko')
