// « Réviser au bon moment » : les cartes du jour, toutes notions réunies, et le quiz mélangé.
// Les dates sont dans memoire.js, les cartes et les questions dans cartes.js. Le contenu d'une notion n'est chargé que si l'on en a besoin.
(() => {
const { el, NOTIONS, lire } = window.Site, { bouton, minuscule } = window.Exercices, { Memoire, Cartes, SUIVI, Compte } = window;
const zone = document.getElementById('jeu'), IDS = Object.keys(NOTIONS), CHOIX = 'revision:notions', TAILLES = [10, 20, 40];
const pluriel = (n, mot, fin = '') => `${n} ${mot}${n > 1 ? 's' : ''}${fin && ` ${fin}${n > 1 ? 's' : ''}`}`;

/* ---------- Charger une notion : son donnees.js pose window.NOTION ---------- */
const chargees = {}; let file = Promise.resolve();
const charger = n => chargees[n] ??= file = file.catch(() => {}).then(() => new Promise((ok, non) => {
  const s = el('script', { src: `${n}/donnees.js` });
  s.onload = () => { s.remove(); ok(window.NOTION); };
  s.onerror = () => { s.remove(); delete chargees[n]; non(new Error(n)); };
  document.head.append(s);
}));
const chargerTout = l => Promise.all(l.map(charger)).then(tout => Object.fromEntries(tout.map(N => [N.notion, N])));

/* ---------- Les notions choisies : celles que l'élève a commencées, tant qu'il n'a rien changé ---------- */
const commencees = () => { const d = Compte.progres(); return IDS.filter(n => d[n] && (Object.keys(d[n].jeux.cartes || {}).length || Object.keys(d[n].jeux.lecture || {}).length)); };
let choix = null;
const choisies = () => choix ??= (lire(CHOIX) || commencees()).filter(n => NOTIONS[n]);
function choisir(liste) { choix = IDS.filter(n => liste.includes(n)); try { localStorage.setItem(CHOIX, JSON.stringify(choix)); } catch { /* navigation privée */ } }
function selecteur(redessiner) {
  const boite = el('fieldset', { class: 'notions-revisees' }, el('legend', {}, 'Dans quelles notions ?'),
    el('div', { class: 'choix-jeu' }, IDS.map(n => bouton(NOTIONS[n], () => { choisir(choisies().includes(n) ? choisies().filter(x => x !== n) : [...choisies(), n]); redessiner(n); }, 'puce', { 'aria-pressed': String(choisies().includes(n)), 'data-notion': n }))),
    el('p', { class: 'raccourcis' }, bouton('Toutes', () => { choisir(IDS); redessiner(); }, 'discret'), bouton('Aucune', () => { choisir([]); redessiner(); }, 'discret'), bouton('Celles que j’ai commencées', () => { choisir(commencees()); redessiner(); }, 'discret')));
  return boite;
}
const page = (titre, texte, ...suite) => { zone.replaceChildren(el('header', {}, el('h1', { tabindex: '-1' }, titre), texte ? el('p', { class: 'note' }, texte) : null), ...suite.flat().filter(Boolean)); document.title = `${titre} – Bac Philo`; };
const attendre = async (faire) => {
  zone.setAttribute('aria-busy', 'true');
  try { await faire(); } catch (e) { console.warn(e); page('Rien n’a pu être chargé', 'Vérifie ta connexion, puis réessaie.', el('p', { class: 'suite' }, bouton('Réessayer', () => attendre(faire)))); }
  zone.removeAttribute('aria-busy');
};

/* ---------- Les cartes du jour ---------- */
let taille = 20, enCours = false;
function etat() {
  const liste = choisies(), dues = liste.flatMap(n => Memoire.aRevoir(n)).filter(c => SUIVI.notions[c.n].cartes[c.id]);
  const vues = liste.flatMap(n => Object.entries(Memoire.fiches(n)).filter(([id]) => SUIVI.notions[n].cartes[id]).map(([id, f]) => ({ n, id, d: f.d, reussites: f.n })));
  const neuves = liste.flatMap(n => { const f = Memoire.fiches(n); return Object.keys(SUIVI.notions[n].cartes).filter(id => !f[id]).map(id => ({ n, id })); });
  return { liste, dues, vues, neuves, total: vues.length + neuves.length, sues: vues.filter(f => Memoire.maitrisee(f.reussites)).length };
}
function prochaineFois(vues) {
  const t = Memoire.jour(), futures = vues.filter(f => f.d > t); if (!futures.length) return '';
  const d = Math.min(...futures.map(f => f.d)), k = futures.filter(f => f.d === d).length;
  return `${pluriel(k, 'carte')} revien${k > 1 ? 'nent' : 't'} ${d - t === 1 ? 'demain' : `dans ${d - t} jours`}.`;
}
function accueil() {
  enCours = false;
  const e = etat(), lot = Math.min(taille, e.dues.length + e.neuves.length), nouvelles = Math.max(0, lot - e.dues.length);
  const dues = Math.min(e.dues.length, lot);
  page('Réviser au bon moment', 'Une carte sue revient de plus en plus tard. Une carte ratée revient le lendemain.',
    el('p', { class: 'resume' }, !e.liste.length ? 'Choisis au moins une notion pour commencer.' : e.dues.length ? `${pluriel(e.dues.length, 'carte')} à revoir aujourd’hui.` : e.vues.length ? ['Rien à revoir aujourd’hui. ', prochaineFois(e.vues)] : `${pluriel(e.neuves.length, 'carte')} à découvrir.`),
    e.liste.length && lot ? el('p', { class: 'suite' }, bouton(e.dues.length ? `Réviser ${pluriel(lot, 'carte')}` : `Apprendre ${pluriel(lot, 'nouvelle')} carte${lot > 1 ? 's' : ''}`, () => attendre(() => reviser(e, lot))),
      el('label', { class: 'taille' }, 'Séance de ', el('select', { onchange: x => { taille = +x.target.value; accueil(); zone.querySelector('.taille select').focus(); } }, TAILLES.map(k => el('option', { value: k, selected: k === taille }, `${k} cartes`)))),
      e.dues.length && nouvelles ? el('span', { class: 'aide' }, `${dues} à revoir et ${pluriel(nouvelles, 'nouvelle')}`) : null) : null,
    selecteur(n => { accueil(); zone.querySelector(n ? `[data-notion=${n}]` : '.raccourcis button').focus(); }),
    e.liste.length ? el('section', { class: 'ou-jen-suis' }, el('h2', {}, 'Où j’en suis'), el('div', { class: 'jauge', 'aria-hidden': 'true' }, e.sues ? el('span', { class: 'su', style: `width:${100 * e.sues / e.total}%` }) : null, e.vues.length - e.sues ? el('span', { class: 'appris', style: `width:${100 * (e.vues.length - e.sues) / e.total}%` }) : null),
      el('dl', { class: 'etats-cartes' }, [['Maîtrisées', e.sues, 'su', 'réussies quatre fois de suite, à des jours différents'], ['En cours', e.vues.length - e.sues, 'appris', 'déjà vues, encore à consolider'], ['Pas encore vues', e.neuves.length, '', 'elles arrivent peu à peu']].map(([nom, k, c, quoi]) => el('div', {}, el('dt', {}, el('span', { class: `point ${c}`, 'aria-hidden': 'true' }), nom), el('dd', {}, el('strong', {}, String(k)), ` ${quoi}`))))) : null,
    el('section', {}, el('h2', {}, 'Comment ça marche'), el('ul', { class: 'consignes-revision' },
      el('li', {}, 'Réponds de mémoire avant de retourner la carte. C’est l’effort de se souvenir qui fait retenir, bien plus que relire.'),
      el('li', {}, 'Si tu savais, la carte revient après 1 jour, puis 3, 7, 15 et 35 jours. Si tu ne savais pas, elle revient dans la séance, puis le lendemain.'),
      el('li', {}, 'Avant l’épreuve de juin 2027, chaque carte apprise repasse au moins une fois.'),
      el('li', {}, 'Dix minutes par jour valent mieux que deux heures le dimanche.')), el('p', { class: 'aide' }, Compte.phrase('Tes révisions'))));
}
async function reviser(e, lot) {
  // D'abord ce qui est dû, les cartes ratées en tête, puis des cartes neuves pour compléter.
  const anciennes = Cartes.melanger(e.dues).sort((a, b) => !!a.reussites - !!b.reussites), neuves = [];
  // Les cartes neuves alternent entre les notions, en commençant par la définition et les questions de cours.
  const files = Cartes.melanger(e.liste).map(n => e.neuves.filter(c => c.n === n));
  while (neuves.length < lot && files.some(f => f.length)) for (const f of files) if (f.length && neuves.length < lot) neuves.push(f.shift());
  const pile = [...anciennes, ...neuves].slice(0, lot), donnees = await chargerTout([...new Set(pile.map(c => c.n))]), paquets = {};
  for (const [n, N] of Object.entries(donnees)) paquets[n] = new Map(Cartes.paquet(N).map(c => [c.id, c]));
  enCours = true;
  const total = pile.length, ratees = new Map(), vues = new Set(); let faites = 0;
  function suivante() {
    if (!pile.length) return bilan();
    const { n, id } = pile[0], c = paquets[n].get(id), encore = ratees.has(`${n}/${id}`);
    const repondre = su => {
      if (!encore) Memoire.repondre(n, id, su);
      vues.add(`${n}/${id}`); pile.shift();
      if (su) faites++; else { ratees.set(`${n}/${id}`, { n, c }); pile.splice(Math.min(pile.length, 4), 0, { n, id }); }
      suivante(); (zone.querySelector('.carte-memo') || zone.querySelector('h1')).focus({ preventScroll: true });
    };
    const geste = (mot, su) => bouton([mot, el('small', {}, encore ? (su ? 'terminé pour aujourd’hui' : 'encore une fois tout à l’heure') : su ? `revient ${Memoire.delai(n, id, true)}` : 'revient dans cette séance')], () => repondre(su), `bouton avec-delai ${su ? 'su' : 'rate'}`);
    const gestes = el('p', { class: 'suite', hidden: true }, geste('À revoir', false), geste('Je savais', true), el('a', { href: `${n}/${c.lien[0]}`, target: '_blank' }, `${c.lien[1]} (nouvel onglet)`));
    const aide = el('p', { class: 'aide' }, encore ? 'Tu l’as manquée tout à l’heure. Essaie encore, de mémoire.' : 'Réponds de mémoire, puis clique sur la carte pour la retourner.');
    page('Ma séance', '', el('p', { class: 'avancement' }, `${pluriel(faites, 'carte')} sur ${total}`), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('span', { class: 'su', style: `width:${100 * faites / total}%` })),
      Cartes.dessiner(c, t => { gestes.hidden = false; aide.textContent = t ? 'Le savais-tu ?' : 'Clique sur la carte pour la retourner.'; }, NOTIONS[n]), aide, gestes, el('p', { class: 'raccourcis' }, bouton('Arrêter ici', () => vues.size ? bilan() : accueil(), 'discret')));
  }
  function bilan() {
    enCours = false;
    const apres = etat(), reste = apres.dues.length;
    page('Séance terminée', '', el('p', { class: 'resume' }, `${pluriel(vues.size, 'carte', 'vue')}${ratees.size ? `, dont ${ratees.size} que tu ne savais pas encore` : ', toutes sues du premier coup'}. ${reste ? `Il en reste ${reste} à revoir aujourd’hui.` : prochaineFois(apres.vues)}`),
      ratees.size ? el('section', { class: 'a-revoir' }, el('h2', {}, 'À relire'), el('dl', {}, [...ratees.values()].flatMap(({ n, c }) => [el('dt', {}, c.recto), el('dd', {}, `${NOTIONS[n]}. `, el('a', { href: `${n}/${c.lien[0]}` }, c.lien[1]))]))) : null,
      el('p', { class: 'suite' }, bouton(reste ? 'Continuer à réviser' : 'Retour aux révisions', () => accueil()), el('a', { href: 'mon-espace.html' }, 'Voir mes progrès')));
    zone.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
  }
  suivante(); scrollTo(0, 0); zone.querySelector('.carte-memo').focus({ preventScroll: true });
}

/* ---------- Le quiz mélangé ---------- */
const QUESTIONS = 12, NOTIONS_PAR_QUIZ = 4;
function accueilQuiz() {
  enCours = false;
  const liste = choisies();
  page('Quiz mélangé', 'Au bac, rien ne dit de quelle notion vient une idée. Ici non plus, les questions ne sont pas rangées : elles passent d’une notion à l’autre.',
    el('p', { class: 'resume' }, liste.length ? `${QUESTIONS} questions dans ${liste.length > NOTIONS_PAR_QUIZ ? `quatre de tes ${liste.length} notions, tirées au sort` : liste.length > 1 ? `tes ${liste.length} notions` : minuscule(NOTIONS[liste[0]])}.` : 'Choisis au moins une notion pour commencer.'),
    liste.length ? el('p', { class: 'suite' }, bouton('Commencer le quiz', () => attendre(lancerQuiz))) : null,
    selecteur(n => { accueilQuiz(); zone.querySelector(n ? `[data-notion=${n}]` : '.raccourcis button').focus(); }),
    el('p', { class: 'aide' }, 'Citations, thèses, objections, distinctions, pièges et duels d’auteurs. Chaque réponse est expliquée. Une question manquée remet sa carte dans tes révisions du lendemain.'));
}
async function lancerQuiz() {
  const tirees = Cartes.melanger(choisies()).slice(0, NOTIONS_PAR_QUIZ), donnees = await chargerTout(tirees);
  // Autant de questions pour chaque notion, puis on mélange le tout.
  const reserve = Object.entries(donnees).flatMap(([n, N]) => Cartes.composer(Cartes.questions(N).map(q => ({ ...q, notion: n })), Math.ceil(QUESTIONS / tirees.length)));
  const liste = Cartes.composer(reserve, Math.min(QUESTIONS, reserve.length)), lieu = el('div', { class: 'quiz' });
  enCours = true;
  page('Quiz mélangé', '', lieu); scrollTo(0, 0);
  Cartes.jouer(lieu, liste, { nom: q => NOTIONS[q.notion], lien: (x, q) => `${q.notion}/${x}`, rate: q => q.carte && Memoire.repondre(q.notion, q.carte, false),
    finir: (points, erreurs) => {
      enCours = false;
      lieu.replaceChildren(el('div', { class: 'fin' }, el('p', { class: 'score' }, `${points} / ${liste.length}`), el('p', {}, points === liste.length ? 'Sans faute, toutes notions mélangées.' : 'Relis les corrections : une erreur expliquée se retient mieux qu’une bonne réponse au hasard.')),
        erreurs.length ? el('section', { class: 'a-revoir' }, el('h2', {}, 'À revoir'), el('dl', {}, erreurs.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))) : '', el('p', { class: 'suite' }, bouton('Un autre quiz', () => attendre(lancerQuiz)), el('a', { href: '#aujourdhui' }, 'Réviser mes cartes')));
      zone.querySelector('h1').focus({ preventScroll: true });
    } });
}

/* ---------- D'une vue à l'autre ---------- */
function montrer(enHaut) {
  const quiz = location.hash === '#quiz';
  document.querySelectorAll('.entete nav a').forEach(a => a.getAttribute('href') === (quiz ? '#quiz' : '#aujourdhui') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  quiz ? accueilQuiz() : accueil();
  if (enHaut) { scrollTo(0, 0); zone.querySelector('h1').focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => montrer(true));
// Des révisions faites ailleurs arrivent : on ne coupe jamais une séance.
let attente; const rafraichir = () => { clearTimeout(attente); attente = setTimeout(() => { if (!enCours && !zone.contains(document.activeElement)) montrer(); }, 200); };
addEventListener('storage', e => { if (/^jeux:/.test(e.key || '')) rafraichir(); });
document.addEventListener('compte', rafraichir);
montrer();
})();
