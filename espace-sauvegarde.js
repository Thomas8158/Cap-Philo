// « Mon espace », la vue « Ma sauvegarde » : tout enregistrer dans un fichier, et le reprendre ici ou sur un autre appareil.
(() => {
const { el, NOTIONS, lire } = window.Site, { PAGES, STYLES, telecharger } = window.Annotations, { bouton } = window.Exercices, Compte = window.Compte, Espace = window.Espace;
const zone = document.getElementById('jeu'), DERNIERE = 'sauvegarde:derniere', FORMAT = 1;
const pluriel = (n, mot, fin = '') => `${n} ${mot}${n > 1 ? 's' : ''}${fin && ` ${fin}${n > 1 ? 's' : ''}`}`;
const jour = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/* ---------- Enregistrer ---------- */
function enregistrer() {
  const le = new Date(), date = [le.getFullYear(), le.getMonth() + 1, le.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  telecharger(`bac-philo-sauvegarde-${date}.json`, JSON.stringify({ site: 'Bac Philo', format: FORMAT, le: le.toISOString(), donnees: Compte.progres() }), 'application/json');
  try { localStorage.setItem(DERNIERE, JSON.stringify(le.getTime())); } catch { /* navigation privée */ }
}

/* ---------- Relire un fichier sans lui faire confiance ----------
   Seul ce qui ressemble à ce que le site écrit lui-même est repris. Le reste est compté, puis laissé de côté. */
const texte = (v, max = 100000) => typeof v === 'string' && v.length <= max, objet = v => !!v && typeof v === 'object' && !Array.isArray(v), entier = v => Number.isInteger(v) && v >= 0;
const NOM = /^(?!__proto__$)[\w/-]{1,120}$/;
const mot = v => v === 'su' || v === 'revoir', score = v => Array.isArray(v) && v.length === 2 && v.every(entier) && v[1] > 0;
const place = v => v === 1 || (objet(v) && /^[\w-]*$/.test(v.ou ?? '') && /^(ch\d+)?$/.test(v.ch ?? '') && typeof v.part === 'number' && typeof v.le === 'number');
const date = v => objet(v) && entier(v.n) && entier(v.d) && entier(v.v);
const VALEURS = [[/^memoire$/, date], [/^(cartes|croiser|textes|reperes)$/, mot], [/^records$/, score], [/^lecture$/, place], [/^disserte-/, v => texte(v) && v !== '']];
const ECRITS = /^(texte|raconte|question|explique)-/;
function annotation(a) {
  if (!objet(a) || !/^[\w-]{1,60}$/.test(a.id) || !Object.hasOwn(STYLES, a.style) || !texte(a.texte, 20000) || !a.texte || !entier(a.debut) || !entier(a.fin) || !/^[\w-]*$/.test(a.ancre ?? '')) return null;
  return { id: a.id, style: a.style, ancre: a.ancre || '', debut: a.debut, fin: a.fin, texte: a.texte, note: texte(a.note) ? a.note : '', titre: texte(a.titre, 500) ? a.titre : '' };
}
function relireFichier(contenu) {
  let x; try { x = JSON.parse(contenu); } catch { x = null; }
  if (!objet(x) || !objet(x.donnees)) throw new Error('Ce fichier n’est pas une sauvegarde de Bac Philo. Choisis un fichier dont le nom commence par « bac-philo ».');
  if (x.format > FORMAT) throw new Error('Cette sauvegarde vient d’une version plus récente du site. Recharge la page, puis réessaie.');
  const donnees = {}; let ignores = 0;
  for (const [n, d] of Object.entries(x.donnees)) {
    if (!Object.hasOwn(NOTIONS, n) || !objet(d)) { ignores++; continue; }
    const sortie = { notes: {}, jeux: {} };
    for (const [p, liste] of Object.entries(objet(d.notes) ? d.notes : {})) {
      if (!Object.hasOwn(PAGES, p) || !Array.isArray(liste)) { ignores++; continue; }
      const bonnes = [...new Map(liste.map(annotation).filter(Boolean).map(a => [a.id, a])).values()];
      ignores += liste.length - bonnes.length;
      if (bonnes.length) sortie.notes[p] = bonnes;
    }
    for (const [nom, v] of Object.entries(objet(d.jeux) ? d.jeux : {})) {
      const juste = VALEURS.find(([re]) => re.test(nom))?.[1];
      if (!NOM.test(nom)) ignores++;
      else if (ECRITS.test(nom)) { if (texte(v) && v) sortie.jeux[nom] = v; else ignores++; }
      else if (juste && objet(v)) {
        const bons = Object.entries(v).filter(([k, y]) => NOM.test(k) && juste(y));
        ignores += Object.keys(v).length - bons.length;
        if (bons.length) sortie.jeux[nom] = Object.fromEntries(bons);
      } else ignores++;
    }
    if (Object.keys(sortie.notes).length || Object.keys(sortie.jeux).length) donnees[n] = sortie;
  }
  return { donnees, ignores, le: Number.isNaN(Date.parse(x.le)) ? null : x.le };
}

/* Ce que contient une copie, en une phrase. */
function contenu(donnees) {
  const tout = Object.values(donnees), somme = f => tout.reduce((s, d) => s + f(d), 0);
  const passages = somme(d => Object.values(d.notes).flat().length), cartes = somme(d => Object.keys(d.jeux.cartes || {}).length), exercices = somme(d => ['records', 'reperes', 'croiser', 'textes'].reduce((s, k) => s + Object.keys(d.jeux[k] || {}).length, 0));
  const lus = somme(d => Object.keys(d.jeux.lecture || {}).filter(k => k.includes('/')).length), ecrits = somme(d => Object.keys(d.jeux).filter(k => ECRITS.test(k)).length), copies = somme(d => Object.keys(d.jeux).filter(k => k.startsWith('disserte-')).length);
  const parties = [passages && pluriel(passages, 'passage', 'annoté'), cartes && pluriel(cartes, 'carte', 'classée'), exercices && pluriel(exercices, 'résultat') + ' d’exercices', lus && pluriel(lus, 'chapitre', 'lu'), ecrits && pluriel(ecrits, 'texte', 'écrit'), copies && pluriel(copies, 'dissertation', 'commencée')].filter(Boolean);
  return parties.length ? parties.join(', ') : tout.length ? 'l’endroit où tu t’es arrêté dans tes lectures' : '';
}

/* ---------- La vue ---------- */
Espace.sauvegarde = message => {
  const quoi = contenu(Compte.progres()), derniere = lire(DERNIERE), suite = el('div', { 'aria-live': 'polite' }, message);
  Espace.occupee = !!message; // la page ne se redessine pas tant que l'élève lit une réponse
  let ecrit = false; try { localStorage.setItem('essai', '1'); localStorage.removeItem('essai'); ecrit = true; } catch { /* refusé */ }
  const date = el('p', { class: 'aide' }, derniere ? `Dernière sauvegarde depuis ce navigateur : le ${jour(derniere)}.` : 'Tu n’as pas encore fait de sauvegarde depuis ce navigateur.');
  const choix = el('input', { type: 'file', id: 'fichier', class: 'hors-vue', accept: '.json,application/json', onchange: async () => {
    const f = choix.files[0]; choix.value = '';
    if (!f) return;
    try {
      if (f.size > 2e7) throw new Error('Ce fichier est trop lourd pour être une sauvegarde de Bac Philo.');
      proposer(relireFichier(await f.text()));
    } catch (e) { Espace.occupee = false; suite.replaceChildren(el('p', { class: 'message souci' }, e.message)); }
  } });
  function proposer({ donnees, ignores, le }) {
    const dedans = contenu(donnees);
    if (!dedans) throw new Error('Cette sauvegarde est vide : il n’y a rien à reprendre.');
    Espace.occupee = true;
    const remplacer = bouton('Remplacer ce qui est ici', () => {
      remplacer.replaceWith(el('span', { class: 'confirmer' }, `Tout ce qui est ici${Compte.email ? ' et dans ton compte' : ''} sera remplacé. `, bouton('Remplacer pour de bon', () => reprendre(donnees, true), 'discret')));
      suite.querySelector('.confirmer button').focus();
    }, 'discret');
    const ajouter = bouton(quoi ? 'Ajouter à ce qui est ici' : 'Reprendre cette sauvegarde', () => reprendre(donnees, false));
    suite.replaceChildren(el('div', { class: 'message' }, el('p', {}, el('strong', {}, le ? `Sauvegarde du ${jour(le)}` : 'Sauvegarde sans date'), ` : ${dedans}, dans ${pluriel(Object.keys(donnees).length, 'notion')}.`),
      ignores ? el('p', {}, `${pluriel(ignores, 'élément')} illisible${ignores > 1 ? 's' : ''} dans ce fichier, laissé${ignores > 1 ? 's' : ''} de côté.`) : null,
      quoi ? el('p', {}, 'En ajoutant, rien ne se perd : si un texte ou une note existe en deux versions, les deux sont gardées.') : null,
      el('p', { class: 'suite' }, ajouter, quoi ? remplacer : null, bouton('Annuler', () => { Espace.occupee = false; suite.replaceChildren(); }, 'discret'))));
    ajouter.focus({ preventScroll: true });
  }
  function reprendre(donnees, tout) {
    const avant = Compte.progres(), complet = Compte.restaurer(donnees, tout);
    const defaire = quoi ? bouton('Revenir à ce qui était là avant', () => { Compte.restaurer(avant, true); Espace.sauvegarde(el('p', { class: 'message' }, 'C’est annulé. Tu as retrouvé ce qui était là avant.')); }, 'discret') : null;
    Espace.sauvegarde(el('div', { class: `message${complet ? '' : ' souci'}` },
      el('p', {}, complet ? 'C’est fait. Ton travail est de retour dans ce navigateur.' : 'Ton navigateur a refusé d’enregistrer une partie de la sauvegarde : il manque de place, ou tu es en navigation privée. Garde bien ton fichier.'),
      el('p', { class: 'suite' }, el('a', { href: '#progres' }, 'Voir mes progrès'), defaire)));
  }

  zone.replaceChildren(Espace.titre('Ma sauvegarde', 'Mets ton travail à l’abri, et retrouve-le sur un autre appareil.'),
    ecrit ? '' : el('p', { class: 'message souci' }, 'Ton navigateur n’enregistre rien pour l’instant, sans doute parce que tu es en navigation privée. Ouvre le site dans une fenêtre normale.'),
    el('section', { class: 'geste-sauvegarde' }, el('h2', {}, 'Enregistrer une copie'),
      el('p', {}, quoi ? `Dans ce navigateur : ${quoi}. Le bouton met tout cela dans un fichier, que tu gardes où tu veux.` : 'Il n’y a encore rien à enregistrer. Annote un cours ou fais un exercice, puis reviens ici.'),
      quoi ? [el('p', { class: 'suite' }, bouton('Enregistrer dans un fichier', () => { enregistrer(); date.textContent = 'Sauvegarde téléchargée. Vérifie qu’elle est bien dans tes fichiers, puis garde-la en lieu sûr.'; })), date] : null),
    el('section', { class: 'geste-sauvegarde' }, el('h2', {}, 'Reprendre une copie'),
      el('p', {}, 'Tu changes d’appareil, ou ton navigateur a tout effacé ? Choisis ton fichier de sauvegarde. Tu verras ce qu’il contient avant de décider.'),
      el('p', { class: 'suite' }, choix, el('label', { class: 'bouton secondaire', for: 'fichier' }, 'Choisir mon fichier')), suite),
    el('section', { class: 'geste-sauvegarde' }, el('h2', {}, 'Quand faire une copie ?'),
      el('ul', {}, Compte.email ? el('li', {}, 'Tu as un compte : ton travail y est déjà gardé. Le fichier est une sécurité de plus.')
        : [el('li', {}, 'Sans compte, ton travail reste dans ce navigateur. Safari, sur iPhone et sur Mac, peut l’effacer quand on reste sept jours sans revenir sur le site.'), el('li', {}, 'Vider l’historique ou les données du navigateur l’efface aussi.'), el('li', {}, 'Avec un ', el('a', { href: 'compte.html' }, 'compte'), ', la copie se fait toute seule, sur tous tes appareils.')],
        el('li', {}, 'Le fichier contient tes notes et tes textes en clair : ne le laisse pas sur un ordinateur partagé.'))));
};
})();
