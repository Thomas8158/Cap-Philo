// L'atelier d'explication de texte. Les textes et leurs corrections viennent de donnees/textes-bac.js (fabriqué par construire/bac.py).
(() => {
const { el, NOTIONS } = window.Site, TEXTES = window.TEXTES_BAC;
const { bouton, melanger, minuscule, retour, voirAvant, choisir, garder, relire, compter, ecrire, copier, etapes } = window.Exercices;
const zone = document.getElementById('jeu'), ROMAINS = ['I', 'II', 'III', 'IV'];

// Rangé avec la première notion du texte : les réponses { 'pascal/theme': 'su' } et ce que l'élève rédige.
const cle = x => `jeux:${x.notions[0]}/textes`, resultat = (x, etape) => (relire(cle(x)) || {})[`${x.id}/${etape}`];
const noter = (x, etape, ok) => garder(cle(x), { ...relire(cle(x)), [`${x.id}/${etape}`]: ok ? 'su' : 'revoir' });
const cleTexte = (x, quoi) => `jeux:${x.notions[0]}/explique-${x.id}-${quoi}`;

const mouvement = (x, k) => x.phrases.filter(p => p[0] === k + 1).map(p => p[1]).join(' ');
// D'un seul bloc tant que les mouvements n'ont pas été cherchés, comme sur le sujet du bac.
const extrait = x => el('div', { class: 'extrait-texte' }, resultat(x, 'mouvements') ? x.mouvements.map((_, k) => el('p', {}, mouvement(x, k))) : el('p', {}, x.phrases.map(p => p[1]).join(' ')));
const reference = x => el('p', { class: 'reference-texte' }, `${x.auteur}, `, el('cite', {}, x.titre), ` (${x.date})`);

/* ---------- Les étapes ---------- */
const ETAPES = [
  ['Lire', x => {
    return [el('p', {}, 'Lis le texte deux fois, sans rien écrire. La première fois, cherche de quoi il parle. La deuxième, demande-toi à chaque phrase : pourquoi l’auteur dit-il cela ici ?'),
      el('p', {}, 'Tu n’as pas besoin de connaître l’auteur. Tu dois en revanche comprendre chaque mot comme il l’emploie. Que veulent dire ceux-ci dans ce texte ? Réponds pour toi, puis vérifie.'),
      el('div', { class: 'mots-texte' }, x.mots.map(([mot, sens]) => el('details', {}, el('summary', {}, mot), el('p', {}, sens))))];
  }],
  ['Le thème', x => question(x, 'theme', 'De quoi parle le texte ?', 'Le thème se dit en quelques mots. Il ne dit pas encore ce que l’auteur en pense.')],
  ['Le problème', x => question(x, 'probleme', 'Quelle difficulté l’auteur cherche-t-il à résoudre ?', 'Un problème naît quand deux idées raisonnables ne vont pas ensemble, ou quand une évidence cesse d’en être une.')],
  ['La thèse', x => question(x, 'these', 'Que répond l’auteur ?', 'La thèse est une phrase complète, avec laquelle on pourrait ne pas être d’accord.')],
  ['Les mouvements', decouper],
  ['Expliquer', x => question(x, 'expl', x.phrase, 'Laquelle de ces trois réponses explique vraiment la phrase ? Expliquer, c’est dire pourquoi l’auteur peut l’affirmer et ce qu’elle change.')],
  ['Rédiger', rediger],
  ['La correction', corriger],
];
const NOTEES = { 1: 'theme', 2: 'probleme', 3: 'these', 4: 'mouvements', 5: 'expl' };

function question(x, quoi, titre, aide) {
  const lieu = el('div'), options = melanger(x[quoi].map(([texte, pourquoi]) => ({ texte, pourquoi })));
  lieu.append(choisir(options, o => !o.pourquoi, (ok, o) => {
    noter(x, quoi, ok); marquer();
    const autres = options.filter(y => y.pourquoi && y !== o);
    lieu.append(retour(ok, ok ? 'Exact.' : 'Pas tout à fait.', ok ? null : el('p', {}, o.pourquoi),
      el('p', { class: 'aide' }, ok ? 'Pourquoi les deux autres ne conviennent pas :' : 'Et l’autre fausse piste :'),
      el('dl', { class: 'raisons' }, autres.map(y => [el('dt', {}, y.texte), el('dd', {}, y.pourquoi)]))));
    suivant(lieu); voirAvant(lieu.querySelector('.retour'));
  }));
  return [el('p', { class: 'question' }, titre), el('p', { class: 'aide' }, aide), lieu];
}

function decouper(x) {
  const debuts = new Set(), n = x.mouvements.length, lieu = el('div'), corps = el('p', {});
  const justes = x.phrases.flatMap(([k], i) => i && k !== x.phrases[i - 1][0] ? [i] : []);
  const phrases = x.phrases.map(([, texte], i) => texte === '[…]' ? el('span', {}, texte) : el('span', i ? { role: 'button', tabindex: 0, 'aria-pressed': 'false', class: 'phrase', onclick: () => basculer(i), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculer(i); } } } : {}, texte));
  corps.append(...phrases.flatMap(p => [p, ' ']));
  const compte = el('p', { class: 'aide', role: 'status' });
  const dire = () => { compte.textContent = debuts.size === n - 1 ? 'Tu peux vérifier.' : debuts.size ? `${debuts.size} coupure${debuts.size > 1 ? 's' : ''} sur ${n - 1}.` : `Il y a ${n - 1} coupures à trouver.`; verifier.disabled = debuts.size !== n - 1; };
  function basculer(i) {
    if (verifier.hidden) return;
    debuts.has(i) ? debuts.delete(i) : debuts.add(i);
    phrases[i].setAttribute('aria-pressed', String(debuts.has(i))); dire();
  }
  const verifier = bouton('Vérifier', () => {
    const trouves = justes.filter(i => debuts.has(i)).length, ok = trouves === justes.length;
    noter(x, 'mouvements', ok); marquer(); verifier.hidden = true; compte.remove();
    lieu.append(retour(ok, ok ? 'Exact.' : trouves ? `${trouves} coupure${trouves > 1 ? 's' : ''} sur ${justes.length} au bon endroit.` : 'Pas tout à fait.', el('p', {}, 'Voici un découpage qui suit le raisonnement. Un autre peut se défendre, si tu sais dire ce que l’auteur fait de nouveau à chaque coupure.')), mouvements(x));
    suivant(lieu); voirAvant(lieu.querySelector('.retour'));
  });
  dire();
  return [el('p', {}, `Un nouveau mouvement commence quand l’auteur fait autre chose : il expliquait, il donne un exemple ; il affirmait, il répond à une objection. Ce texte en a ${n}. Touche les phrases où commence un nouveau mouvement.`),
    el('p', { class: 'aide' }, 'Cherche les mots qui articulent : car, or, mais, donc, ainsi, d’ailleurs.'), el('div', { class: 'extrait-texte a-couper' }, corps), compte, el('p', { class: 'suite' }, verifier), lieu];
}
const mouvements = (x, complet = false) => el('ol', { class: 'mouvements-texte' }, x.mouvements.map(([titre, fait, explique], k) => el('li', {}, el('strong', {}, titre), el('p', { class: 'aide' }, `De « ${debut(mouvement(x, k))}… » à « …${fin(mouvement(x, k))} »`), el('p', {}, fait), complet ? el('p', {}, explique) : null)));
const debut = t => t.split(' ').slice(0, 4).join(' ').replace(/[ ,;:]+$/, ''), fin = t => t.split(' ').slice(-4).join(' ').replace(/[.!?\u00a0 ]+$/, '');

function rediger(x) {
  const quoi = [['introduction', 'L’introduction'], ['mouvement', `L’explication du mouvement ${ROMAINS[x.redige[0] - 1]}`]];
  const CONSIGNES = {
    introduction: ['Présente le thème et l’idée courante que le texte dérange', 'Donne la thèse de l’auteur, en une phrase à toi', 'Pose le problème, sous forme de question', 'Annonce les mouvements, avec ce que l’auteur fait dans chacun'],
    mouvement: ['Dis ce que l’auteur fait dans ce passage', 'Cite peu, et explique chaque citation', 'Définis les mots importants comme l’auteur les emploie', 'Donne un exemple à toi', 'Montre à quoi le passage sert dans l’ensemble'],
  };
  const contenu = el('div'); let ici = 'introduction';
  function montrer() {
    const corrige = ici === 'introduction' ? x.intro : x.redige[1];
    const lire = () => relire(cleTexte(x, ici)) || '';
    const comparer = bouton('Comparer avec un exemple rédigé', () => { lieu.replaceChildren(el('h3', {}, 'Un exemple rédigé'), el('p', { class: 'exemple-redige' }, corrige), el('p', { class: 'aide' }, 'Ce n’est pas la seule bonne réponse. Compare la démarche : as-tu expliqué, ou répété le texte avec d’autres mots ?')); voirAvant(lieu); });
    const juger = () => { comparer.disabled = compter(lire()) < 25; };
    const lieu = el('div');
    contenu.replaceChildren(
      el('div', { class: 'choix-jeu', role: 'group', 'aria-label': 'Que rédiger ?' }, quoi.map(([q, nom]) => bouton(nom, () => { ici = q; montrer(); contenu.querySelector(`[aria-pressed=true]`).focus(); }, 'puce', { 'aria-pressed': String(q === ici) }))),
      ici === 'mouvement' ? el('blockquote', { class: 'extrait-texte' }, el('p', {}, mouvement(x, x.redige[0] - 1))) : '',
      el('ul', { class: 'consignes' }, CONSIGNES[ici].map(c => el('li', {}, c))),
      ecrire(ici === 'introduction' ? 'Mon introduction' : 'Mon explication', lire(), v => { garder(cleTexte(x, ici), v); juger(); marquer(); }, { rows: 10, repere: 'Écris ici. Ton texte est enregistré au fur et à mesure.' }),
      el('p', { class: 'suite' }, comparer, copier('Copier mon texte', lire)), el('p', { class: 'aide' }, 'L’exemple s’ouvre à partir de 25 mots : écris d’abord.'), lieu);
    juger();
  }
  montrer();
  return [contenu];
}

function corriger(x) {
  const rubrique = (titre, ...contenu) => el('section', {}, el('h3', {}, titre), ...contenu);
  return [el('p', { class: 'aide' }, 'Une lecture possible, avec ce qu’il faut avoir vu. Fais d’abord les étapes : lire une correction n’apprend pas à expliquer.'),
    el('dl', { class: 'distinctions resume-texte' }, [['Thème', x.theme], ['Problème', x.probleme], ['Thèse', x.these]].map(([a, b]) => [el('dt', {}, a), el('dd', {}, b[0][0])])),
    rubrique('Les mouvements', mouvements(x, true)),
    rubrique('Une phrase expliquée', el('blockquote', { class: 'extrait-texte' }, el('p', {}, x.phrase)), el('p', {}, x.expl[0][0])),
    rubrique('Les contresens à éviter', el('dl', { class: 'raisons' }, x.contresens.map(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))),
    rubrique('L’intérêt du texte et ses limites', x.discuter.map(d => el('p', {}, d)), el('p', { class: 'aide' }, 'Discuter le texte n’est utile que si tu l’as d’abord expliqué en entier.')),
    rubrique('Une introduction rédigée', el('p', { class: 'exemple-redige' }, x.intro)),
    rubrique(`Le mouvement ${ROMAINS[x.redige[0] - 1]} expliqué`, el('p', { class: 'exemple-redige' }, x.redige[1])),
    rubrique('Pour aller plus loin', el('ul', { class: 'suites-texte' }, el('li', {}, el('a', { href: x.cours }, 'Le chapitre du cours')), el('li', {}, el('a', { href: `philosophes/${x.philosophe}.html` }, x.auteur)), el('li', {}, el('a', { href: x.source[0], target: '_blank', rel: 'noopener' }, 'Le texte dans son œuvre, sur Wikisource'))))];
}

/* ---------- Un texte, étape par étape ---------- */
let texte, ici = 0, nav;
const fait = i => NOTEES[i] ? !!resultat(texte, NOTEES[i]) : i === 6 ? ['introduction', 'mouvement'].some(q => relire(cleTexte(texte, q))) : false;
const marquer = () => { const n = etapes(ETAPES.map(([nom], i) => [nom, fait(i)]), ici, aller); nav?.replaceWith(n); nav = n; };
const suivant = apres => apres.append(el('p', { class: 'suite' }, bouton('Étape suivante', () => aller(ici + 1))));
function aller(i) {
  ici = i; marquer();
  const [nom, contenu] = ETAPES[i], panneau = el('section', { class: 'panneau', 'aria-labelledby': 'etape' }, el('h2', { id: 'etape', tabindex: '-1' }, nom), contenu(texte));
  if (!NOTEES[i] && i < ETAPES.length - 1) suivant(panneau);
  zone.querySelector('.panneau').replaceWith(panneau); zone.querySelector('.volet-texte .extrait-texte').replaceWith(extrait(texte));
  // Pour découper, le texte est déjà dans l'étape : inutile de l'avoir deux fois.
  zone.querySelector('.deux-volets').classList.toggle('seul', i === 4);
  const h = panneau.querySelector('h2'); h.focus({ preventScroll: true });
  if (h.getBoundingClientRect().top < 60 || h.getBoundingClientRect().top > innerHeight * .7) h.scrollIntoView({ block: 'start' });
}
function ouvrirTexte(x) {
  texte = x; nav = el('div');
  zone.replaceChildren(el('header', {}, el('p', { class: 'fil-croisement' }, el('a', { href: '#' }, 'Tous les textes')), el('h1', { tabindex: '-1' }, x.auteur), el('p', { class: 'note' }, el('cite', {}, x.titre), ` (${x.date})`)), nav,
    el('div', { class: 'deux-volets' }, el('details', { class: 'volet-texte', open: true }, el('summary', {}, 'Le texte'), extrait(x), reference(x), el('p', { class: 'provenance' }, x.source[1])), el('section', { class: 'panneau' })));
  document.title = `Expliquer un texte : ${x.auteur} – Bac Philo`;
  aller(0);
}

function accueil() {
  const n = x => Object.values(NOTEES).filter(e => resultat(x, e) === 'su').length;
  zone.replaceChildren(el('header', {}, el('h1', { tabindex: '-1' }, 'L’atelier d’explication'), el('p', { class: 'note' }, 'Dix-huit textes d’auteurs du programme, à travailler comme le jour du bac : du premier regard à la rédaction. Chaque réponse est expliquée.')),
    el('ul', { class: 'liste-textes' }, TEXTES.map(x => el('li', {}, el('a', { href: `#${x.id}` }, el('strong', {}, x.auteur), el('cite', {}, x.titre), el('span', {}, x.theme[0][0]), el('small', {}, x.notions.map(y => NOTIONS[y]).join(' · ')), n(x) ? el('em', {}, n(x) === 5 ? 'Toutes les étapes réussies' : `${n(x)} étape${n(x) > 1 ? 's' : ''} réussie${n(x) > 1 ? 's' : ''} sur 5`) : null)))),
    el('p', { class: 'aide' }, 'Première fois ? Commence par ', el('a', { href: 'explication.html' }, 'la méthode de l’explication de texte'), '.'));
  document.title = 'L’atelier d’explication de texte – Bac Philo';
}

let deja = false;
function ouvrir() {
  const x = TEXTES.find(t => t.id === location.hash.slice(1));
  x ? ouvrirTexte(x) : accueil();
  if (deja || x) scrollTo(0, 0);
  if (deja) zone.querySelector('h1').focus({ preventScroll: true });
  deja = true;
}
addEventListener('hashchange', ouvrir);
ouvrir();
})();
