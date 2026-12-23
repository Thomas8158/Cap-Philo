// « Mon espace » : les progrès et les textes de l'élève. Les notes sont dans espace-notes.js, la sauvegarde dans espace-sauvegarde.js.
// Tout se calcule à partir de ce que les exercices ont gardé (Compte.progres) et de donnees/suivi.js (fabriqué par construire/suivi.py).
(() => {
const { el, NOTIONS } = window.Site, SUIVI = window.SUIVI, Compte = window.Compte;
const { bouton, minuscule, compter, copier } = window.Exercices;
const zone = document.getElementById('jeu'), VUES = window.Espace;
const IDS = Object.keys(NOTIONS), pluriel = (n, mot, fin = '') => `${n} ${mot}${n > 1 ? 's' : ''}${fin && ` ${fin}${n > 1 ? 's' : ''}`}`;
const RIEN = { notes: {}, jeux: {} };

/* ---------- Ce qui compte pour chaque compétence ----------
   Un élément est « réussi », « à revoir » ou pas encore essayé. Les compétences ne se mélangent jamais. */
const COMPETENCES = {
  cours: { nom: 'Comprendre le cours', quoi: 'Les questions de chaque chapitre et les quiz', aller: n => `${n}/entrainement.html#flashcards-2` },
  definitions: { nom: 'Définitions et distinctions', quoi: 'Définir la notion et distinguer les mots proches', aller: n => `${n}/entrainement.html#flashcards-5` },
  philosophes: { nom: 'Philosophes', quoi: 'Retrouver la thèse d’un auteur, et qui lui répond', aller: n => `${n}/entrainement.html#flashcards-4` },
  citations: { nom: 'Citations', quoi: 'Savoir de qui elles sont, et à quoi elles servent', aller: n => `${n}/entrainement.html#flashcards-3` },
  croisements: { nom: 'Croiser les notions', quoi: 'Le lien, le problème, les auteurs et le plan', aller: n => n ? `croiser.html#${n}` : 'croiser-exercices.html', partout: true },
  dissertation: { nom: 'Dissertation', quoi: 'Trouver le problème, construire un plan, repérer les erreurs', aller: n => n ? `${n}/entrainement.html#problematiser` : 'atelier-dissertation.html', partout: true },
  explication: { nom: 'Explication de texte', quoi: 'Le thème, le problème, la thèse, les mouvements', aller: () => 'atelier-explication.html', partout: true },
};
const CARTES = { q: 'cours', n: 'definitions', d: 'definitions', a: 'philosophes', c: 'citations' };
const SCORES = [['quiz', 'cours', 'Quiz mélangé'], ['trous', 'cours', 'Texte à trous'], ['carte', 'cours', 'Reconstruire la carte', 'reconstruire'], ['vrai-faux', 'cours', 'Vrai, faux ou piège ?'], ['paires', 'philosophes', 'Les paires'], ['repliques', 'philosophes', 'Qui répond à qui ?'],
  ['problematiser', 'dissertation', 'Trouver le problème'], ['plan', 'dissertation', 'Construire le plan'], ['progressif', 'dissertation', 'Plan progressif'], ['erreurs', 'dissertation', 'Copie à corriger'], ['puzzle', 'dissertation', 'Puzzle de dissertation'], ['tri', 'dissertation', 'Tri de cartes']];
const ETAPES = {
  croiser: { lien: 'le lien', probleme: 'le problème', auteurs: 'les auteurs', plan: 'le plan' },
  textes: { theme: 'le thème', probleme: 'le problème', these: 'la thèse', mouvements: 'les mouvements', expl: 'expliquer une phrase' },
};
const BON = .8; // un exercice noté est réussi à partir de huit bonnes réponses sur dix

function elements(donnees) {
  const liste = [], jeux = n => (donnees[n] || RIEN).jeux;
  for (const n of IDS) {
    const { cartes = {}, records = {} } = jeux(n);
    for (const [id, [nom, lien]] of Object.entries(SUIVI.notions[n].cartes))
      liste.push({ c: CARTES[id[0]], notions: [n], nom, etat: cartes[id], relire: `${n}/${lien}`, refaire: `${n}/entrainement.html#flashcards-1` });
    for (const [id, c, nom, page = id] of SCORES) {
      const r = records[id];
      liste.push({ c, notions: [n], nom: r && id !== 'problematiser' ? `${nom} Meilleur score : ${r[0]} sur ${r[1]}`.replace(/([^?]) Meilleur/, '$1. Meilleur') : nom, etat: r && (r[0] / r[1] >= BON ? 'su' : 'revoir'), refaire: `${n}/entrainement.html#${page}` });
    }
  }
  for (const [id, a, b] of SUIVI.croisements)
    for (const [etape, nom] of Object.entries(ETAPES.croiser))
      liste.push({ c: 'croisements', notions: [a, b], nom: `${NOTIONS[a]} et ${minuscule(NOTIONS[b])} : ${nom}`, etat: jeux(a).croiser?.[`${b}/${etape}`], relire: `croisements/${id}.html`, refaire: `croiser-exercices.html#${id}` });
  for (const [id, auteur, titre, notions] of SUIVI.textes)
    for (const [etape, nom] of Object.entries(ETAPES.textes))
      liste.push({ c: 'explication', notions, nom: `${auteur}, ${titre} : ${nom}`, etat: jeux(notions[0]).textes?.[`${id}/${etape}`], refaire: `atelier-explication.html#${id}` });
  for (const [id, titre, notions] of SUIVI.reperes)
    liste.push({ c: 'definitions', notions, nom: `Repère : ${titre}`, etat: jeux(notions[0]).reperes?.[id], refaire: `reperes.html#${id}` });
  return liste;
}
const bilan = liste => ({ su: liste.filter(x => x.etat === 'su').length, revoir: liste.filter(x => x.etat === 'revoir').length, sur: liste.length });
const chapitresLus = (donnees, n) => SUIVI.notions[n].chapitres.filter(([id]) => ['cours', 'cours-allege'].some(v => (donnees[n]?.jeux.lecture || {})[`${v}/${id}`])).length;
const jauge = ({ su, revoir, sur }) => el('div', { class: 'jauge', 'aria-hidden': 'true' }, su ? el('span', { class: 'su', style: `width:${100 * su / sur}%` }) : null, revoir ? el('span', { class: 'rate', style: `width:${100 * revoir / sur}%` }) : null);
const enMots = ({ su, revoir, sur }) => su + revoir ? `${pluriel(su, 'réussi')}, ${revoir} à revoir, sur ${sur}` : 'Pas encore commencé';

/* ---------- Mes progrès ---------- */
let choisie = ''; // une notion, ou toutes
function progres() {
  const donnees = Compte.progres(), tout = elements(donnees), liste = tout.filter(x => !choisie || x.notions.includes(choisie));
  const total = bilan(liste), travaillees = IDS.filter(n => donnees[n]), lus = (choisie ? [choisie] : IDS).reduce((s, n) => s + chapitresLus(donnees, n), 0);
  const parCompetence = Object.entries(COMPETENCES).map(([id, c]) => { const siens = liste.filter(x => x.c === id); return { id, ...c, siens, ...bilan(siens) }; });
  const recente = [...travaillees].sort((a, b) => dernier(donnees[b]) - dernier(donnees[a]))[0];
  const cible = choisie || recente || 'etat';
  const selection = el('p', { class: 'choix-notion' }, el('label', {}, 'Mes progrès dans ', el('select', { onchange: e => { choisie = e.target.value; montrer(); zone.querySelector('.choix-notion select').focus(); } },
    el('option', { value: '' }, 'les 17 notions'), IDS.map(n => el('option', { value: n, selected: n === choisie }, NOTIONS[n])))));

  const fragile = parCompetence.filter(x => x.revoir).sort((a, b) => b.revoir - a.revoir)[0];
  const resume = !total.su && !total.revoir && !lus
    ? el('p', { class: 'resume' }, choisie ? `Tu n’as encore rien travaillé dans cette notion. ` : 'Rien à montrer pour l’instant. Dès que tu lis un chapitre ou que tu réponds à un exercice, tes progrès s’affichent ici. ', el('a', { href: `${cible}/cours.html` }, `Lire le cours sur ${minuscule(NOTIONS[cible])}`))
    : el('p', { class: 'resume' }, `${pluriel(lus, 'chapitre', 'lu')}, ${pluriel(total.su, 'réponse', 'réussie')}, ${total.revoir} à revoir. `, fragile ? ['Là où tu as le plus à revoir : ', el('a', { href: `#revoir-${fragile.id}`, onclick: e => { e.preventDefault(); ouvrirLacunes(fragile.id); } }, minuscule(fragile.nom)), '.'] : null);

  const dues = (choisie ? [choisie] : IDS).reduce((s, n) => s + window.Memoire.aRevoir(n).filter(c => SUIVI.notions[n].cartes[c.id]).length, 0);
  const duJour = dues ? el('p', { class: 'resume' }, `${pluriel(dues, 'carte')} à revoir aujourd’hui. `, el('a', { href: 'reviser.html' }, 'Réviser')) : '';
  const competences = el('section', {}, el('h2', {}, 'Compétence par compétence'),
    el('ul', { class: 'competences' }, parCompetence.map(x => el('li', {},
      el('div', {}, el('strong', {}, x.nom), el('span', {}, x.quoi)),
      el('div', {}, jauge(x), el('span', { class: 'mesure' }, x.sur ? enMots(x) : 'Pas encore de texte sur cette notion')),
      el('a', { href: x.aller(x.partout ? choisie : cible), 'aria-label': `${x.partout || choisie ? 'M’entraîner' : `M’entraîner sur ${minuscule(NOTIONS[cible])}`} : ${minuscule(x.nom)}` }, x.partout || choisie ? 'M’entraîner' : `M’entraîner sur ${minuscule(NOTIONS[cible])}`)))));

  zone.replaceChildren(titre('Mes progrès', 'Chaque compétence est suivie à part, d’après tes réponses aux exercices.'), selection, resume, duJour, rappelSauvegarde(donnees) || '', competences, lacunes(parCompetence),
    ...(choisie ? [ecrits(donnees, choisie), chapitres(donnees, choisie)] : [parNotion(donnees, tout)]),
    el('p', { class: 'aide methode-suivi' }, 'Une carte est réussie quand tu l’as classée « Acquis », un exercice noté à partir de huit bonnes réponses sur dix. Ces chiffres disent ce que tu as travaillé, pas la note que tu auras. ', Compte.phrase('Tes scores')));
}
const dernier = d => Math.max(0, ...Object.values(d.jeux.lecture || {}).map(x => x.le || 0));

/* Ce qui est à revoir, avec où le relire et où recommencer. */
const PREMIERS = 5;
function lacunes(parCompetence) {
  const aRevoir = parCompetence.filter(x => x.revoir);
  if (!aRevoir.length) return '';
  return el('section', { id: 'lacunes' }, el('h2', {}, 'À revoir'), el('p', { class: 'note' }, 'Ce que tu as manqué ou classé « À revoir ». Une bonne réponse l’enlève de la liste.'),
    aRevoir.map((x, i) => {
      const liste = x.siens.filter(y => y.etat === 'revoir');
      const ligne = y => el('li', {}, el('span', {}, y.nom, !choisie && y.notions.length === 1 ? el('small', {}, NOTIONS[y.notions[0]]) : null), el('span', { class: 'gestes-revoir' }, y.relire ? el('a', { href: y.relire }, 'Relire') : null, el('a', { href: y.refaire }, 'Refaire')));
      const ul = el('ul', { class: 'a-refaire' }, liste.slice(0, PREMIERS).map(ligne));
      const suite = liste.length > PREMIERS ? bouton(liste.length === PREMIERS + 1 ? 'Voir le dernier' : `Voir les ${liste.length - PREMIERS} autres`, e => { const lignes = liste.slice(PREMIERS).map(ligne); ul.append(...lignes); e.currentTarget.remove(); lignes[0].querySelector('a').focus(); }, 'discret') : null;
      return el('details', { id: `revoir-${x.id}`, open: aRevoir.length < 3 || !i }, el('summary', {}, x.nom, el('span', {}, ` (${x.revoir})`)), ul, suite);
    }));
}
function ouvrirLacunes(id) { const d = document.getElementById(`revoir-${id}`); d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('summary').focus({ preventScroll: true }); }

/* Les 17 notions, puis le détail de l'une d'elles. */
function parNotion(donnees, tout) {
  const commencees = [], autres = [];
  for (const n of IDS) {
    const b = bilan(tout.filter(x => x.notions.includes(n))), lus = chapitresLus(donnees, n), notes = Object.values((donnees[n] || RIEN).notes).flat().length;
    (b.su + b.revoir + lus + notes ? commencees : autres).push({ n, b, lus, notes });
  }
  return el('section', {}, el('h2', {}, 'Notion par notion'),
    commencees.length ? el('table', { class: 'notions-suivies' },
      el('thead', {}, el('tr', {}, ['Notion', 'Chapitres lus', 'Exercices', 'Notes'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, commencees.map(({ n, b, lus, notes }) => el('tr', {},
        el('th', { scope: 'row' }, bouton(NOTIONS[n], () => { choisie = n; montrer(true); }, 'discret', { 'aria-label': `Voir mes progrès : ${minuscule(NOTIONS[n])}` })),
        el('td', { 'data-nom': 'Chapitres lus' }, `${lus} sur ${SUIVI.notions[n].chapitres.length}`), el('td', { 'data-nom': 'Exercices' }, jauge(b), el('span', { class: 'mesure' }, enMots(b))), el('td', { 'data-nom': 'Notes' }, String(notes)))))) : null,
    autres.length ? el('p', { class: 'pas-commencees' }, el('strong', {}, commencees.length ? 'Pas encore commencées : ' : 'Par où commencer : '), autres.flatMap(({ n }, i) => [i ? ', ' : '', el('a', { href: `${n}/cours.html` }, minuscule(NOTIONS[n]))]), '.') : null);
}
function chapitres(donnees, n) {
  const lecture = donnees[n]?.jeux.lecture || {}, cartes = donnees[n]?.jeux.cartes || {};
  const questions = id => Object.entries(SUIVI.notions[n].cartes).filter(([, [, lien]]) => lien === `cours.html#${id}`).map(([q]) => cartes[q]);
  return el('section', {}, el('h2', {}, 'Chapitre par chapitre'), el('ol', { class: 'chapitres-suivis' }, SUIVI.notions[n].chapitres.map(([id, nom]) => {
    const lu = ['cours', 'cours-allege'].some(v => lecture[`${v}/${id}`]), q = questions(id), su = q.filter(x => x === 'su').length;
    return el('li', {}, el('a', { href: `${n}/cours.html#${id}` }, nom), el('span', {}, [lu ? 'Lu' : 'Pas encore lu', q.length ? `${su} question${su > 1 ? 's' : ''} sur ${q.length}` : null].filter(Boolean).join(' · ')));
  })));
}
const ecrits = (donnees, n) => {
  const notes = Object.values((donnees[n] || RIEN).notes).flat().length, t = textes(donnees).filter(x => x.n === n).length;
  return notes + t ? el('p', { class: 'ecrits' }, 'Dans cette notion, tu as ', enumererNoeuds([notes ? el('a', { href: '#notes', onclick: () => VUES.notesDe(n) }, pluriel(notes, 'passage', 'annoté')) : null, t ? el('a', { href: '#textes' }, pluriel(t, 'texte', 'écrit')) : null].filter(Boolean)), '.') : '';
};
const enumererNoeuds = l => l.flatMap((x, i) => i ? [' et ', x] : [x]);

/* Sans compte, le navigateur peut tout effacer : on le rappelle à qui a déjà beaucoup travaillé. */
function rappelSauvegarde(donnees) {
  if (Compte.email) return null;
  const travail = Object.values(donnees).reduce((s, { notes, jeux }) => s + Object.values(notes).flat().length + Object.values(jeux.cartes || {}).length + Object.keys(jeux).length, 0);
  const jours = (Date.now() - (window.Site.lire('sauvegarde:derniere') || 0)) / 864e5;
  if (travail < 15 || jours < 14) return null;
  return el('p', { class: 'rappel-sauvegarde' }, jours > 9999 ? 'Ton travail n’est gardé que dans ce navigateur. ' : `Ta dernière sauvegarde date de ${Math.floor(jours)} jours. `, el('a', { href: '#sauvegarde' }, 'Enregistre une copie'), ', c’est un seul bouton.');
}

/* ---------- Mes textes ---------- */
const NOMS_TEXTES = [
  [/^texte-introduction$/, () => 'Une introduction', n => `${n}/entrainement.html#ecrire`], [/^texte-/, () => 'Un paragraphe', n => `${n}/entrainement.html#ecrire`],
  [/^raconte-/, () => 'Explique-le en cinq phrases', n => `${n}/entrainement.html#expliquer`], [/^question-/, () => 'Une question centrale', n => `${n}/entrainement.html#problematiser`],
  [/^explique-(.+)-introduction$/, m => `Introduction de l’explication : ${auteurDe(m)}`, (n, m) => `atelier-explication.html#${m}`], [/^explique-(.+)-mouvement$/, m => `Un mouvement expliqué : ${auteurDe(m)}`, (n, m) => `atelier-explication.html#${m}`],
];
const auteurDe = id => { const t = SUIVI.textes.find(x => x[0] === id); return t ? `${t[1]}, ${t[2]}` : id; };
const CHAMPS = ['probleme', 'intro', 'p0', 'p1', 'p2', 'paragraphe', 'conclusion'];
function textes(donnees) {
  return IDS.flatMap(n => Object.entries((donnees[n] || RIEN).jeux).map(([nom, v]) => {
    if (nom.startsWith('disserte-') && v && typeof v === 'object') {
      const id = nom.slice(9), site = id.match(/^([a-z]+-[a-z]+)-(\d+)$/), corps = Object.entries(v).filter(([k]) => !['sujet', 'notion2', 'parties'].includes(k)).map(x => x[1]).join(' ');
      return { n, nom: v.sujet || 'Une dissertation', sorte: 'Dissertation', extrait: CHAMPS.map(k => v[k]).find(Boolean) || corps, mots: compter(corps), lien: `atelier-dissertation.html#${site ? `${site[1]}/${site[2]}` : `mien/${n}/${id}`}` };
    }
    for (const [re, titre, lien] of NOMS_TEXTES) { const m = nom.match(re); if (m && typeof v === 'string' && v.trim()) return { n, nom: titre(m[1]), extrait: v, mots: compter(v), lien: lien(n, m[1]), copie: v }; }
    return null;
  }).filter(Boolean));
}
VUES.textes = () => {
  const liste = textes(Compte.progres());
  zone.replaceChildren(titre('Mes textes', 'Tout ce que tu as rédigé dans les exercices et les ateliers.'),
    liste.length ? el('ul', { class: 'mes-textes' }, liste.map(x => el('li', {},
      el('p', { class: 'aide' }, [x.sorte, NOTIONS[x.n], pluriel(x.mots, 'mot')].filter(Boolean).join(' · ')), el('h2', {}, el('a', { href: x.lien }, x.nom)),
      x.extrait ? el('p', { class: 'extrait' }, window.Annotations.abreger(x.extrait, 320)) : null,
      el('p', { class: 'suite' }, el('a', { href: x.lien }, 'Continuer'), x.copie ? copier('Copier', () => x.copie) : null))))
      : el('div', { class: 'vide-espace' }, el('p', {}, 'Tu n’as encore rien rédigé. Choisis un exercice : ton texte se garde tout seul, et tu le retrouves ici.'),
        el('p', { class: 'suite' }, el('a', { class: 'bouton', href: 'atelier-dissertation.html' }, 'Commencer une dissertation'), el('a', { class: 'bouton secondaire', href: 'atelier-explication.html' }, 'Expliquer un texte'))));
};

/* ---------- D'une vue à l'autre ---------- */
const titre = VUES.titre;
VUES.progres = progres;
const ici = () => { const h = location.hash.slice(1); return ['progres', 'notes', 'textes', 'sauvegarde'].includes(h) ? h : 'progres'; };
function montrer(enHaut) {
  const v = ici();
  VUES.occupee = false;
  VUES[v]();
  document.querySelectorAll('.entete nav a').forEach(a => a.getAttribute('href') === `#${v}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${zone.querySelector('h1').textContent} – Bac Philo`;
  if (enHaut === true) { scrollTo(0, 0); zone.querySelector('h1').focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => montrer(true));
// Une note prise dans un autre onglet, ou arrivée d'un autre appareil : on ne redessine pas sous les doigts de l'élève.
let attente;
const rafraichir = () => { clearTimeout(attente); attente = setTimeout(() => { if (!zone.querySelector('textarea:focus, input:focus, select:focus') && !VUES.occupee) montrer(); }, 150); };
addEventListener('storage', e => { if (/^(notes|jeux):/.test(e.key || '')) rafraichir(); });
document.addEventListener('compte', rafraichir);
addEventListener('pageshow', e => { if (e.persisted) montrer(); }); // retour en arrière depuis un exercice
montrer();
})();
