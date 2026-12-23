// Exercices d'une notion. Les contenus viennent de donnees.js (fabriqué à partir du cours).
(() => {
const N = window.NOTION, zone = document.getElementById('jeu'), menu = document.getElementById('menu');

/* ---------- Outils communs ---------- */
const el = (balise, attributs = {}, ...enfants) => {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...enfants.flat().filter(x => x != null && x !== false));
  return e;
};
const bouton = (texte, onclick, classe = 'bouton', plus = {}) => el('button', { type: 'button', class: classe, onclick, ...plus }, texte);
const melanger = t => { const r = [...t]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
// Mélange qui ne rend jamais la bonne réponse toute faite.
const desordre = t => { let r; do r = melanger(t); while (t.length > 1 && r.every((x, i) => x === t[i])); return r; };
const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const cle = nom => `jeux:${N.notion}/${nom}`;
const memoire = {};
const lire = nom => { try { return JSON.parse(localStorage.getItem(cle(nom))) ?? memoire[nom]; } catch { return memoire[nom]; } };
const ecrire = (nom, v) => { memoire[nom] = v; try { localStorage.setItem(cle(nom), JSON.stringify(v)); document.dispatchEvent(new Event('sauvegarde')); } catch {} };
const record = (jeu, points, sur) => { const r = lire('records') || {}; if (!r[jeu] || points / sur > r[jeu][0] / r[jeu][1]) { r[jeu] = [points, sur]; ecrire('records', r); } };

const AUTEURS = window.Cartes.auteurs(N), Memoire = window.Memoire;
const CENTRAUX = AUTEURS.filter(a => a.fiche);
const trouver = nom => AUTEURS.find(a => a.court === nom || a.nom === nom || a.nom.split(' ').at(-1) === nom || nom.startsWith(a.court + ' '));

// Les mêmes couleurs que le surligneur : jaune l'idée, bleu la référence, vert l'exemple, rose le problème.
const COULEUR = { 'Accroche': 'exemple', 'Définitions': 'idee', 'Paradoxe': 'probleme', 'Problématique': 'probleme', 'Annonce du plan': 'idee',
  'Idée': 'idee', 'Argument': 'idee', 'Référence': 'citation', 'Exemple': 'exemple', 'Retour au sujet': 'probleme' };

let nettoyer = null; // arrête minuteur ou voix quand on quitte un exercice
const poser = (...noeuds) => { corps.replaceChildren(...noeuds.flat().filter(Boolean)); };
const retour = (ok, texte, plus) => el('div', { class: `retour ${ok ? 'juste' : 'faux'}`, role: 'status' }, el('strong', {}, ok ? 'Exact.' : 'Pas tout à fait.'), ' ', texte, plus);
const choixDe = (nom, options, valeur, change) => el('div', { class: 'choix-jeu', role: 'group', 'aria-label': nom }, options.map(([v, t]) => bouton(t, () => change(v), 'puce', { 'aria-pressed': String(v === valeur) })));
const voirAvant = noeud => { const r = noeud.getBoundingClientRect(); if (r.height > innerHeight - 160) noeud.scrollIntoView({ block: 'start' }); else if (r.bottom > innerHeight || r.top < 100) noeud.scrollIntoView({ block: 'nearest' }); };
const lien = (href, texte) => el('a', { href }, texte);
let corps;

function fin(jeu, points, sur, rejouer, erreurs = []) {
  record(jeu, points, sur);
  const part = points / sur;
  poser(el('div', { class: 'fin' },
    el('p', { class: 'score' }, `${points} / ${sur}`),
    el('p', {}, part === 1 ? 'Sans faute. Tu peux passer à un autre exercice.' : part >= .7 ? 'C’est solide. Relis ce qui t’a échappé, puis recommence.' : 'Relis les corrections ci-dessous, puis réessaie : c’est en se trompant qu’on retient.')),
    erreurs.length ? el('section', { class: 'a-revoir' }, el('h2', {}, 'À revoir'), el('dl', {}, erreurs.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))) : null,
    el('p', { class: 'suite' }, bouton('Recommencer', rejouer), lien('#', 'Tous les exercices')));
}

/* ---------- Voir et comparer ---------- */
function comparer() {
  const presets = [
    ...N.tableaux.map((t, i) => ({ id: `t${i}`, nom: /\s:\s/.test(t.titre) && t.titre.length > 38 ? maj(t.titre.split(/\s:\s/)[1]) : t.titre, tableau: t })),
    ...N.duels.map((d, i) => ({ id: `d${i}`, nom: d.noms.join(' / '), duel: d })),
    { id: 'libre', nom: 'Choisir mes auteurs' },
  ];
  let actif = presets[0], choisis = CENTRAUX.slice(0, 2).map(a => a.id);
  const LIGNES = [['Son problème', a => a.probleme], ['Sa thèse', a => a.these], ['Son argument', a => a.fiche?.argument || a.argument], ['Une citation', a => a.citation && el('div', {}, el('span', { class: 'cite' }, a.citation), a.source && el('small', {}, a.source))], ['Sa limite', a => a.limite]];
  const faceAFace = (auteurs, reponses) => {
    const lignes = [...(reponses ? [['Sa réponse', (a, i) => el('strong', {}, reponses[i])]] : []), ...LIGNES];
    return el('div', { class: 'cote-a-cote', style: `--n: ${auteurs.length}` },
      auteurs.map((a, i) => el('article', { class: a.auteur ? `colonne ${a.auteur.position}` : 'colonne' },
        el('h3', {}, a.nom),
        a.auteur ? el('p', { class: 'place' }, N.legende[a.auteur.position]) : el('p', { class: 'place' }, 'Position discutée dans le cours, sans fiche à part'),
        lignes.map(([titre, f]) => { const v = a.auteur || titre === 'Sa réponse' ? f(a.auteur || {}, i) : null; return el('div', { class: 'ligne' }, v ? [el('h4', {}, titre), el('div', {}, v)] : null); }),
        a.auteur ? lien(`auteurs.html#${a.auteur.id}`, 'Voir sa fiche') : null)));
  };
  function rendre() {
    let vue;
    if (actif.tableau) {
      const t = actif.tableau;
      vue = el('div', { class: 'defile' }, el('table', { class: 'comparer' }, el('thead', {}, el('tr', {}, el('td'), t.colonnes.map(c => el('th', { scope: 'col' }, c)))),
        el('tbody', {}, t.lignes.map(l => el('tr', {}, el('th', { scope: 'row' }, l[0]), l.slice(1).map(c => el('td', {}, c)))))));
    } else if (actif.duel) {
      const d = actif.duel;
      vue = [el('p', { class: 'question' }, d.question), d.texte ? el('p', {}, d.texte) : null, faceAFace(d.noms.map(n => ({ nom: n, auteur: trouver(n) })), d.reponses)];
    } else {
      vue = [el('div', { class: 'choix-jeu', role: 'group', 'aria-label': 'Auteurs à comparer' }, AUTEURS.map(a => bouton(a.court, () => {
        choisis = choisis.includes(a.id) ? choisis.filter(x => x !== a.id) : [...choisis, a.id].slice(-3); rendre();
      }, 'puce', { 'aria-pressed': String(choisis.includes(a.id)) }))),
        choisis.length ? faceAFace(choisis.map(i => AUTEURS.find(a => a.id === i)).map(a => ({ nom: a.court, auteur: a }))) : el('p', {}, 'Choisis deux ou trois auteurs.')];
    }
    poser(choixDe('Comparaisons', presets.map(p => [p, p.nom]), actif, p => { actif = p; rendre(); }), vue);
  }
  rendre();
}

/* ---------- Se tester ---------- */
// #flashcards-1 ouvre les cartes « à revoir », #flashcards-2 à 5 un seul paquet (liens de « Mon espace »).
function flashcards(option) {
  const cartes = window.Cartes.paquet(N);
  let tri = lire('cartes') || {}, type = { 2: 'Questions', 3: 'Citations', 4: 'Auteurs', 5: 'Définitions' }[option] || 'Toutes', seulement = option === '1' && Object.values(tri).includes('revoir'), pile = [], total = 0;
  const lot = () => cartes.filter(c => (type === 'Toutes' || c.type === type));
  function relancer() { pile = melanger(lot().filter(c => seulement ? tri[c.id] === 'revoir' : tri[c.id] !== 'su')); total = pile.length; rendre(); }
  function classer(c, etat) { Memoire.repondre(N.notion, c.id, etat === 'su'); tri = lire('cartes'); pile.shift(); rendre(); corps.querySelector('.carte-memo')?.focus(); }
  function rendre() {
    const l = lot(), su = l.filter(c => tri[c.id] === 'su').length, revoir = l.filter(c => tri[c.id] === 'revoir').length;
    const barres = [
      choixDe('Paquet', ['Toutes', ...new Set(cartes.map(c => c.type))].map(t => [t, t]), type, t => { type = t; seulement = false; relancer(); }),
      el('p', { class: 'avancement' }, `${pluriel(su, 'carte')} acquise${su > 1 ? 's' : ''}, ${revoir} à revoir, sur ${l.length}`),
      el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('span', { class: 'su', style: `width:${100 * su / l.length}%` }), el('span', { class: 'rate', style: `width:${100 * revoir / l.length}%` })),
    ];
    const c = pile[0];
    if (!c) {
      poser(barres, el('div', { class: 'fin' }, el('p', { class: 'question' }, revoir ? `Paquet terminé. Il te reste ${pluriel(revoir, 'carte')} à revoir.` : 'Tout est acquis dans ce paquet.')),
        el('p', { class: 'suite' }, revoir ? bouton('Reprendre les « à revoir »', () => { seulement = true; relancer(); }) : null,
          bouton('Remettre ce paquet à zéro', () => { tri = { ...lire('cartes') }; l.forEach(x => delete tri[x.id]); ecrire('cartes', tri); Memoire.oublier(N.notion, l.map(x => x.id)); seulement = false; relancer(); }, 'bouton secondaire')));
      return;
    }
    const geste = (mot, su) => bouton([mot, el('small', {}, `revient ${Memoire.delai(N.notion, c.id, su)}`)], () => classer(c, su ? 'su' : 'revoir'), `bouton avec-delai ${su ? 'su' : 'rate'}`);
    const gestes = el('p', { class: 'suite', hidden: true }, geste('À revoir', false), geste('Acquis', true), lien(...c.lien));
    const carte = window.Cartes.dessiner(c, t => { gestes.hidden = false; aide.textContent = t ? 'Le savais-tu ?' : 'Clique sur la carte pour la retourner.'; });
    const aide = el('p', { class: 'aide' }, 'Réponds de mémoire, puis clique sur la carte pour la retourner.');
    poser(barres, carte, aide, gestes, el('p', { class: 'aide' }, `Encore ${pluriel(pile.length, 'carte')} dans ce tour.`));
  }
  relancer();
}

function quiz() {
  const liste = window.Cartes.composer(window.Cartes.questions(N).map(q => ({ ...q, notion: N.notion })), 10);
  const zoneQuiz = el('div', { class: 'quiz' });
  poser(el('p', {}, 'Dix questions de toutes sortes : citations, thèses, objections, distinctions, pièges et duels d’auteurs. Le tirage change à chaque fois.'), zoneQuiz);
  window.Cartes.jouer(zoneQuiz, liste, { rate: q => q.carte && Memoire.repondre(N.notion, q.carte, false), finir: (points, erreurs) => fin('quiz', points, liste.length, quiz, erreurs) });
}

// Les phrases viennent du cours (la réponse de chaque chapitre), les mots cachés de construire/memoriser.txt.
function trous() {
  let moitie = 0;
  function rendre() {
    const texte = N.trous[moitie], cases = [];
    let ici = 0, essais = 0;
    const paragraphes = texte.map(([ch, phrase]) => el('p', {}, phrase.split(/((?:\S*’)?\[.+?\][.,]?)/).map((x, i) => {
      if (i % 2 === 0) return x;
      const [, avant, mot, apres] = x.match(/(.*)\[(.+)\](.*)/), c = { mot, ch, pris: null };
      c.bouton = bouton('', () => { if (c.pris) liberer(c); ici = cases.indexOf(c); montrer(); }, 'case-trou');
      cases.push(c);
      return el('span', { class: 'trou' }, avant, c.bouton, apres); // « l’ » et le point restent collés au trou
    })));
    const mots = melanger(cases).map(({ mot }) => bouton(mot, e => { const c = cases[ici]; if (!c || c.juste) return; if (c.pris) liberer(c); c.pris = e.currentTarget; c.pris.disabled = true; c.bouton.classList.remove('mauvaise'); const vide = cases.findIndex(x => !x.pris); ici = vide < 0 ? ici : cases.findIndex((x, k) => k > ici && !x.pris) >= 0 ? cases.findIndex((x, k) => k > ici && !x.pris) : vide; montrer(); (mots.find(m => !m.disabled) || verifier).focus({ preventScroll: true }); }, 'puce'));
    const liberer = c => { c.pris.disabled = false; c.pris = null; c.bouton.classList.remove('mauvaise'); };
    const montrer = () => {
      cases.forEach((c, k) => { c.bouton.textContent = c.pris ? c.pris.textContent : '…'; c.bouton.setAttribute('aria-label', c.pris ? `Trou ${k + 1} : ${c.pris.textContent}` : `Trou ${k + 1}, vide`); c.bouton.classList.toggle('ici', k === ici && !c.juste); });
      const reste = cases.filter(c => !c.pris).length;
      verifier.disabled = reste > 0; info.textContent = reste ? `Encore ${pluriel(reste, 'mot')} à placer. Le trou encadré est celui que tu remplis.` : 'Tout est rempli : vérifie.';
    };
    const info = el('p', { class: 'aide', role: 'status' }), bilan = el('div');
    const verifier = bouton('Vérifier', () => {
      essais++;
      const faux = cases.filter(c => c.pris.textContent !== c.mot), justes = cases.length - faux.length;
      if (essais === 1) record('trous', justes, cases.length);
      cases.forEach(c => { c.juste = !faux.includes(c); c.bouton.classList.toggle('bonne', c.juste); c.bouton.classList.toggle('mauvaise', !c.juste); c.bouton.disabled = c.juste; });
      if (faux.length && essais === 1) {
        faux.forEach(liberer); faux.forEach(c => c.bouton.classList.add('mauvaise')); ici = cases.indexOf(faux[0]); montrer();
        info.textContent = `${justes} sur ${cases.length}. Les mots mal placés sont retirés : essaie encore une fois, puis tu auras la correction.`; return;
      }
      cases.forEach(c => { c.bouton.disabled = true; c.bouton.textContent = c.mot; c.bouton.classList.remove('ici'); }); verifier.remove(); reserve.remove(); info.textContent = '';
      const aRelire = [...new Set((faux.length ? faux : cases).map(c => c.ch))].map(id => N.chapitres.find(c => c.id === id));
      bilan.replaceChildren(retour(!faux.length, faux.length ? 'Le texte complet est au-dessus. Relis les idées d’où viennent les mots manqués :' : essais === 1 ? 'Tout est juste du premier coup. Les idées derrière ces phrases :' : 'Tout est à sa place. Les idées derrière ces phrases :'),
        el('dl', { class: 'idees-trous' }, aRelire.flatMap(c => [el('dt', {}, lien(`cours.html#${c.id}`, c.titre)), ...c.points.map(p => el('dd', {}, p))])),
        el('p', { class: 'suite' }, bouton(moitie ? 'Revenir à la première moitié' : 'Passer à la deuxième moitié', () => { moitie = 1 - moitie; rendre(); }), bouton('Recommencer', rendre, 'bouton secondaire')));
      voirAvant(bilan);
    }, 'bouton', { disabled: true });
    const reserve = el('div', { class: 'choix-jeu mots-a-placer', role: 'group', 'aria-label': 'Mots à placer' }, mots);
    poser(choixDe('Partie du cours', [[0, 'Chapitres 1 à 4'], [1, 'Chapitres 5 à 8']], moitie, m => { moitie = m; rendre(); }), el('p', {}, 'Ces phrases résument le cours. Remets chaque mot à sa place : elles sont à savoir redire.'),
      el('div', { class: 'texte-troue' }, paragraphes), reserve, info, el('p', { class: 'suite' }, verifier), bilan);
    montrer();
  }
  rendre();
}

function reconstruire() {
  const branches = melanger(N.chapitres.filter(c => c.points.length > 1)).slice(0, 4).sort((a, b) => N.chapitres.indexOf(a) - N.chapitres.indexOf(b));
  poser(el('p', {}, 'Voici quatre branches de la carte mentale. Les idées des philosophes se sont détachées : remets chacune sous la question à laquelle elle répond.'),
    colonnes({ jeu: 'carte', rejouer: reconstruire, titres: branches.map(c => c.titre), cartes: branches.flatMap((c, col) => melanger(c.points).slice(0, 2).map(texte => ({ texte, col }))),
      bravo: el('div', { class: 'retour juste' }, el('strong', {}, 'Ce que chaque branche conclut'), el('dl', { class: 'idees-trous' }, branches.flatMap(c => [el('dt', {}, lien(`cours.html#${c.id}`, c.titre)), el('dd', {}, c.reponse)])), lien('carte.html', 'Voir la carte entière')) }));
}

function vraiFaux() {
  const DUREE = 20;
  function questions() {
    // Des attributions justes ou fausses s'ajoutent aux affirmations écrites, pour que « vrai » et « faux » soient équilibrés.
    const attribuer = a => { const vrai = Math.random() < .8, autre = melanger(CENTRAUX.filter(x => x !== a))[0];
      return { texte: `${a.resume.replace(/\.?$/, '.')} C’est ${(vrai ? a : autre).court} qui soutient cette idée.`, vrai, pourquoi: `${vrai ? 'C’est bien' : 'C’est'} ${a.court}. ${a.fiche.argument}` }; };
    const vrais = melanger(N.vraiFaux.filter(q => q.vrai)), autres = melanger(N.vraiFaux.filter(q => !q.vrai));
    return melanger([...vrais.slice(0, 3), ...autres.slice(0, 5), ...melanger(CENTRAUX).slice(0, 2).map(attribuer)]);
  }
  function accueil() {
    poser(el('p', {}, 'Dix affirmations. Certaines sont justes, d’autres fausses, et beaucoup reprennent les pièges les plus fréquents dans les copies.'),
      el('div', { class: 'modes' },
        bouton([el('strong', {}, 'Mode détente'), el('span', {}, 'Prends ton temps')], () => jouer(false), 'mode'),
        bouton([el('strong', {}, 'Mode chrono'), el('span', {}, `${DUREE} secondes par affirmation`)], () => jouer(true), 'mode')));
  }
  function jouer(chrono) {
    const liste = questions(), erreurs = [];
    let i = 0, points = 0, minuterie;
    nettoyer = () => clearInterval(minuterie);
    function poserQuestion() {
      if (i >= liste.length) return fin('vrai-faux', points, liste.length, () => jouer(chrono), erreurs);
      const q = liste[i], question = /\?$/.test(q.texte);
      const sablier = el('div', { class: 'sablier' }, el('span'));
      const repondre = r => {
        clearInterval(minuterie);
        const ok = r === q.vrai;
        if (ok) points++; else erreurs.push([q.texte, q.pourquoi]);
        [vrai, faux].forEach(b => { b.disabled = true; });
        (q.vrai ? vrai : faux).classList.add('bonne');
        if (r != null && !ok) (r ? vrai : faux).classList.add('mauvaise');
        const suite = bouton(i + 1 < liste.length ? 'Suivante' : 'Voir mon score', () => { i++; poserQuestion(); });
        const bloc = el('div', {}, r == null ? el('div', { class: 'retour faux', role: 'status' }, el('strong', {}, 'Temps écoulé.'), ' ', q.pourquoi) : retour(ok, q.pourquoi), q.piege ? el('p', { class: 'etiquette' }, 'Piège classique') : null, el('p', { class: 'suite' }, suite));
        corps.append(bloc); suite.focus({ preventScroll: true }); voirAvant(bloc);
      };
      const vrai = bouton(question ? 'Oui' : 'Vrai', () => repondre(true), 'reponse'), faux = bouton(question ? 'Non' : 'Faux', () => repondre(false), 'reponse');
      poser(el('p', { class: 'avancement' }, `Affirmation ${i + 1} sur ${liste.length} · ${pluriel(points, 'point')}`), chrono ? sablier : null, el('p', { class: 'question' }, q.texte), el('div', { class: 'deux-reponses' }, vrai, faux));
      if (chrono) {
        const depart = Date.now();
        minuterie = setInterval(() => {
          const reste = 1 - (Date.now() - depart) / (DUREE * 1000);
          sablier.firstChild.style.width = Math.max(0, reste * 100) + '%';
          if (reste <= 0) repondre(null);
        }, 100);
      }
    }
    poserQuestion();
  }
  accueil();
}

function paires() {
  const SERIES = {
    these: ['Auteur et idée', CENTRAUX.map(a => [a.court, a.resume])],
    oeuvre: ['Auteur et œuvre', CENTRAUX.filter(a => a.oeuvre).map(a => [a.court, a.oeuvre])],
    citation: ['Auteur et citation', AUTEURS.filter(a => a.citation).map(a => [a.court, a.citation])],
    limite: ['Auteur et limite', CENTRAUX.map(a => [a.court, a.limite])],
    notion: ['Notion et définition', N.distinctions.flatMap(([t, d]) => { const m = t.split(' / '), r = d.split(' / '); return m.length === r.length ? [m.map((x, i) => [x, r[i]])] : []; })],
  };
  let serie = 'these';
  function jouer() {
    // Pour les notions, on garde les deux termes d'une même distinction : c'est là qu'on se trompe.
    const lot = serie === 'notion' ? melanger(SERIES.notion[1]).slice(0, 3).flat() : melanger(SERIES[serie][1].filter(([a, b], i, t) => t.findIndex(x => x[1] === b) === i)).slice(0, 5);
    let choisi = null, essais = 0, trouves = 0; const rates = new Map();
    const info = el('p', { class: 'aide', role: 'status' }, 'Choisis un nom à gauche, puis ce qui lui correspond.');
    const gauche = melanger(lot).map(p => bouton(maj(p[0]), e => { gauche.forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); choisi = [p, e.currentTarget]; }, 'jeton', { 'aria-pressed': 'false' }));
    const droite = desordre(lot).map(p => bouton(maj(p[1]), e => {
      const b = e.currentTarget;
      if (!choisi) { info.textContent = 'Choisis d’abord un nom à gauche.'; return; }
      essais++;
      if (choisi[0] === p) {
        trouves++;
        [choisi[1], b].forEach(x => { x.disabled = true; x.classList.add(`paire-${trouves}`); });
        choisi[1].setAttribute('aria-pressed', 'false'); choisi = null;
        info.textContent = 'Exact.';
        if (trouves === lot.length) setTimeout(() => fin('paires', lot.length, essais, jouer, [...rates.values()].map(x => [maj(x[0]), maj(x[1])])), 900);
      } else {
        rates.set(choisi[0][0], choisi[0]);
        b.classList.add('secoue'); setTimeout(() => b.classList.remove('secoue'), 400);
        info.textContent = `Non : ce n’est pas ${/^[A-ZÀÉÊÎÔ]/.test(choisi[0][0]) && serie !== 'notion' ? choisi[0][0] : `« ${choisi[0][0]} »`}. Essaie encore.`;
      }
    }, 'jeton'));
    poser(choixDe('Série', Object.entries(SERIES).filter(([, s]) => s[1].length > 2).map(([k, s]) => [k, s[0]]), serie, k => { serie = k; jouer(); }), info, el('div', { class: 'colonnes-paires' }, el('div', {}, gauche), el('div', {}, droite)));
  }
  jouer();
}

/* ---------- Construire une dissertation ---------- */
const choixSujet = (index, change) => el('label', { class: 'sujet' }, 'Sujet ', el('select', { onchange: e => change(+e.target.value) }, N.plans.map((p, i) => el('option', { value: i, selected: i === index }, p.sujet))));

function repliques() {
  const liste = melanger(N.repliques), erreurs = [];
  let i = 0, points = 0;
  function poserQuestion() {
    if (i >= liste.length) return fin('repliques', points, liste.length, repliques, erreurs);
    const r = liste[i], autres = melanger(N.repliques.filter(x => x !== r && x.a !== r.a && x.a !== r.de)).filter((x, j, t) => t.findIndex(y => y.a === x.a) === j).slice(0, 2);
    const options = melanger([r, ...autres]).map(o => bouton([el('strong', {}, o.a), el('span', {}, o.reponse)], e => {
      const ok = o === r;
      if (ok) points++; else erreurs.push([`${r.de} : ${r.argument}`, `${r.a} répond : ${r.reponse}`]);
      options.forEach((b, j) => { b.disabled = true; });
      e.currentTarget.classList.add(ok ? 'bonne' : 'mauvaise');
      options.find(b => b.dataset.ok)?.classList.add('bonne');
      const suite = bouton(i + 1 < liste.length ? 'Duel suivant' : 'Voir mon score', () => { i++; poserQuestion(); });
      const bloc = el('div', {}, retour(ok, ok ? 'Cette réplique vise bien l’argument de départ.' : `Cette idée se défend, mais elle vise un autre problème. La bonne réplique : ${r.a}.`), el('p', { class: 'suite' }, suite));
      corps.append(bloc); suite.focus({ preventScroll: true }); voirAvant(bloc);
    }, 'replique', { 'data-ok': o === r }));
    poser(el('p', { class: 'avancement' }, `Duel ${i + 1} sur ${liste.length} · ${pluriel(points, 'point')}`),
      el('div', { class: 'bulle' }, el('strong', {}, r.de), el('p', {}, r.argument)),
      el('p', { class: 'aide' }, 'Quelle réplique lui répond le mieux ?'), el('div', { class: 'repliques' }, options),
      el('p', { class: 'aide' }, 'Ces échanges reconstruisent le débat avec nos mots. Ne les cite pas entre guillemets.'));
  }
  poserQuestion();
}

function problematiser() {
  let index = 0;
  function rendre() {
    const p = N.plans[index], at = N.ateliers[index], choisies = new Set();
    const cartes = melanger([...at.intuitions.map(t => ({ t, ok: true })), ...at.leurres.map(([t, pourquoi]) => ({ t, pourquoi }))]);
    const suite = el('div');
    const boutons = cartes.map(c => bouton(c.t, e => {
      const b = e.currentTarget;
      if (choisies.has(c)) choisies.delete(c); else if (choisies.size < 2) choisies.add(c); else return;
      b.setAttribute('aria-pressed', String(choisies.has(c)));
      verifier.disabled = choisies.size !== 2; suite.replaceChildren();
    }, 'jeton', { 'aria-pressed': 'false' }));
    const verifier = bouton('Vérifier', () => {
      const fausses = [...choisies].filter(c => !c.ok);
      if (fausses.length) {
        suite.replaceChildren(el('div', { class: 'retour faux', role: 'status' }, el('strong', {}, 'Ces deux idées ne forment pas encore un paradoxe.'), fausses.map(c => el('p', {}, `« ${c.t} » ${c.pourquoi}`))));
        voirAvant(suite); return;
      }
      record('problematiser', 1, 1);
      boutons.forEach((b, i) => { b.disabled = true; b.classList.add(cartes[i].ok ? 'bonne' : 'eteinte'); });
      verifier.remove();
      const cleTexte = `question-${p.id}`;
      const essai = el('textarea', { rows: 3, 'data-cle': cleTexte, 'aria-label': 'Ma question centrale', placeholder: 'Écris ta question en une phrase', oninput: e => ecrire(cleTexte, e.target.value) });
      essai.value = lire(cleTexte) || '';
      const modele = el('div', { hidden: true },
        el('p', { class: 'definition coul-probleme' }, el('strong', {}, 'Une formulation possible. '), maj(p.probleme)),
        el('p', {}, 'La recette : une première idée, puis « mais » ou « pourtant », puis l’idée contraire. La question naît du choc entre les deux. Elle ne répète pas le sujet.'),
        el('p', { class: 'suite' }, lien(`#plan-${index + 1}`, 'Construire le plan de ce sujet'), lien(`cours.html#${p.id}`, 'Voir le plan détaillé')));
      suite.replaceChildren(retour(true, 'Les deux idées semblent vraies, et pourtant elles s’opposent : voilà le paradoxe.'),
        el('h2', {}, 'Formule la question centrale'), essai,
        el('p', { class: 'suite' }, bouton('Comparer avec une formulation', e => { modele.hidden = false; e.currentTarget.remove(); voirAvant(modele); })), modele);
      voirAvant(suite);
    }, 'bouton', { disabled: true });
    poser(choixSujet(index, i => { index = i; rendre(); }), el('p', { class: 'question' }, p.sujet),
      el('p', {}, 'Un problème naît de deux idées qui semblent vraies et qui se contredisent. Choisis-les parmi ces quatre.'),
      el('div', { class: 'jetons' }, boutons), el('p', { class: 'suite' }, verifier), suite);
  }
  rendre();
}

// Placer des cartes dans des colonnes : on clique la carte puis la colonne, ou on la fait glisser à la souris.
function colonnes({ titres, cartes, bravo, jeu, rejouer }) {
  let tenue = null, essais = 0;
  const reserve = el('div', { class: 'reserve', 'data-col': '-1' }), info = el('p', { class: 'aide', role: 'status' }, 'Clique sur une carte, puis sur sa colonne. À la souris, tu peux aussi la faire glisser.');
  const bacs = titres.map((t, i) => el('section', { class: 'bac', 'data-col': i }, bouton(t, () => ranger(bacs[i]), 'titre-bac'), el('div', { class: 'contenu' })));
  const lacher = () => { tenue?.setAttribute('aria-pressed', 'false'); tenue = null; plateau.classList.remove('en-main'); };
  function ranger(lieu, carte = tenue) {
    if (!carte) { info.textContent = 'Choisis d’abord une carte.'; return; }
    (lieu.querySelector('.contenu') || lieu).append(carte);
    carte.classList.remove('bonne', 'mauvaise'); lacher();
    const reste = reserve.children.length;
    verifier.disabled = reste > 0;
    info.textContent = reste ? `Encore ${pluriel(reste, 'carte')} à placer.` : 'Tout est placé : vérifie.';
  }
  const jetons = desordre(cartes).map(c => {
    const b = el('button', { type: 'button', class: 'jeton', 'aria-pressed': 'false' }, c.titre ? el('strong', {}, c.titre) : null, c.texte, c.appui ? el('small', {}, c.appui) : null);
    b.carte = c;
    let glisse = null;
    b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button && !b.disabled) glisse = { x: e.clientX, y: e.clientY, bouge: false, id: e.pointerId }; });
    b.addEventListener('pointermove', e => {
      if (!glisse) return;
      const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
      if (!glisse.bouge && Math.hypot(dx, dy) < 6) return;
      if (!glisse.bouge) { glisse.bouge = true; b.setPointerCapture(glisse.id); b.classList.add('glisse'); }
      b.style.transform = `translate(${dx}px, ${dy}px)`;
      const sous = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset.col);
      plateau.querySelectorAll('.survol').forEach(x => x.classList.remove('survol')); sous?.classList.add('survol');
    });
    const finir = e => {
      if (!glisse?.bouge) { glisse = null; return; }
      const sous = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset.col);
      b.style.transform = ''; b.classList.remove('glisse'); plateau.querySelectorAll('.survol').forEach(x => x.classList.remove('survol'));
      if (sous) ranger(sous, b);
      setTimeout(() => { glisse = null; }); // laisse passer le clic qui suit
    };
    b.addEventListener('pointerup', finir); b.addEventListener('pointercancel', finir);
    b.addEventListener('click', () => {
      if (glisse?.bouge) return;
      const deja = tenue === b; lacher();
      if (!deja) { tenue = b; b.setAttribute('aria-pressed', 'true'); plateau.classList.add('en-main'); info.textContent = 'Maintenant, clique sur la colonne où la placer.'; }
    });
    return b;
  });
  bacs.forEach(b => b.addEventListener('click', e => { if (tenue && !e.target.closest('.jeton, .titre-bac')) ranger(b); }));
  reserve.append(...jetons);
  const verifier = bouton('Vérifier', () => {
    essais++;
    let justes = 0;
    jetons.forEach(b => { const ok = +b.closest('[data-col]').dataset.col === b.carte.col; justes += ok; b.classList.toggle('bonne', ok); b.classList.toggle('mauvaise', !ok); });
    if (essais === 1) record(jeu, justes, jetons.length);
    if (justes < jetons.length) { info.textContent = `${justes} sur ${jetons.length} : les cartes marquées en rouge sont mal placées. Déplace-les et vérifie à nouveau.`; return; }
    jetons.forEach(b => { b.disabled = true; });
    info.textContent = essais === 1 ? 'Tout est juste du premier coup.' : 'Tout est à sa place.';
    verifier.remove();
    const bloc = el('div', {}, bravo, el('p', { class: 'suite' }, bouton('Recommencer', rejouer, 'bouton secondaire')));
    plateau.after(bloc); voirAvant(bloc);
  }, 'bouton', { disabled: true });
  const plateau = el('div', { class: 'plateau' }, reserve, el('div', { class: 'bacs', style: `--n: ${titres.length}` }, bacs), el('p', { class: 'suite' }, verifier));
  return [info, plateau];
}

const ROMAIN = ['I', 'II', 'III'];
function construirePlan(option) {
  let index = +(option || 1) - 1;
  function rendre() {
    const p = N.plans[index];
    poser(choixSujet(index, i => { index = i; rendre(); }), el('p', { class: 'question' }, p.sujet), el('p', { class: 'definition coul-probleme' }, el('strong', {}, 'Problème. '), maj(p.probleme)),
      colonnes({
        jeu: 'plan', rejouer: rendre, titres: p.parties.map((x, i) => `${ROMAIN[i]}. ${x.titre}`),
        cartes: p.parties.flatMap((x, i) => x.arguments.map(a => ({ texte: a.idee, appui: a.appui, col: i }))),
        bravo: el('div', { class: 'retour juste' }, el('strong', {}, 'La réponse du plan. '), maj(p.reponse), ' ', lien(`cours.html#${p.id}`, 'Voir le plan détaillé')),
      }));
  }
  rendre();
}

// Le plan se construit une partie après l'autre : chaque bon choix dévoile ses arguments et ouvre le choix suivant.
function planProgressif() {
  let index = 0;
  const ROLES = ['Dans ce plan, la première partie prend au sérieux la réponse qui vient d’abord à l’esprit, et lui donne ses meilleurs arguments.', 'La deuxième partie part de ce que la première laissait de côté : elle répond « pourtant », sans répéter.', 'La troisième partie ne compte pas les points. Elle change la question, ou montre à quelle condition les deux premières se tiennent.', 'La conclusion répond à la question posée, en tenant compte du chemin parcouru.'];
  const CONSIGNES = ['Par quoi commencer ?', 'Qu’est-ce qui vient contredire cette première partie ?', 'Comment dépasser cette opposition ?', 'À quelle réponse ce plan conduit-il ?'];
  function rendre() {
    const p = N.plans[index], ailleurs = N.plans.filter(x => x !== p);
    let etape = 0, points = 0;
    const plan = el('ol', { class: 'plan-monte' }), choix = el('div');
    function avancer() {
      const bonne = etape < 3 ? p.parties[etape].titre : maj(p.reponse);
      const fausses = etape === 3 ? melanger(ailleurs).slice(0, 2).map(x => maj(x.reponse))
        : [...p.parties.slice(etape + 1).map(x => x.titre), ...melanger(ailleurs).map(x => x.parties[etape].titre)].filter(x => x !== bonne).slice(0, 2);
      let premier = true;
      const info = el('div'), options = melanger([bonne, ...fausses]).map(t => bouton(t, e => {
        const b = e.currentTarget;
        if (t !== bonne) {
          premier = false; b.disabled = true; b.classList.add('mauvaise');
          const sienne = p.parties.findIndex(x => x.titre === t);
          info.replaceChildren(retour(false, sienne > etape ? `Cette idée a sa place dans ce plan, mais plus tard : ${sienne === 1 ? 'elle répond à une objection qui n’a pas encore été posée' : 'elle dépasse une opposition que tu n’as pas encore montrée'}.` : `Cette phrase vient du plan d’un autre sujet : « ${ailleurs.find(x => maj(x.reponse) === t || x.parties.some(y => y.titre === t)).sujet} » Relis bien la question posée ici.`)); return;
        }
        if (premier) points++;
        if (etape < 3) plan.append(el('li', {}, el('strong', {}, bonne), el('ul', {}, p.parties[etape].arguments.map(a => el('li', {}, a.idee, el('small', {}, a.appui))))));
        else plan.after(el('p', { class: 'definition coul-idee' }, el('strong', {}, 'Réponse. '), bonne));
        const role = ROLES[etape++];
        if (etape === 4) { record('progressif', points, 4); choix.replaceChildren(retour(true, `${role} Tu as trouvé ${points} étape${points > 1 ? 's' : ''} sur 4 du premier coup.`, el('p', {}, lien(`cours.html#${p.id}`, 'Voir le plan détaillé'))), el('p', { class: 'suite' }, index < N.plans.length - 1 ? bouton('Sujet suivant', () => { index++; rendre(); }) : null, bouton('Recommencer', rendre, 'bouton secondaire'))); }
        else { avancer(); choix.prepend(retour(true, role)); }
        choix.querySelector('.jeton, .bouton')?.focus({ preventScroll: true }); voirAvant(choix);
      }, 'jeton'));
      choix.replaceChildren(el('h2', {}, CONSIGNES[etape]), el('div', { class: 'reponses' }, options), info);
    }
    poser(choixSujet(index, i => { index = i; rendre(); }), el('p', { class: 'question' }, p.sujet), el('p', { class: 'definition coul-probleme' }, el('strong', {}, 'Problème. '), maj(p.probleme)), plan, choix);
    avancer();
  }
  rendre();
}

// Une copie écrite pour l'exercice, avec quatre erreurs (construire/memoriser.txt).
function copieACorriger() {
  const { sujet, phrases } = N.copie, total = phrases.filter(x => x[1]).length;
  const info = el('p', { class: 'aide', role: 'status' }), bilan = el('div');
  const compter = () => { const n = boutons.filter(b => b.getAttribute('aria-pressed') === 'true').length; info.textContent = n ? `${pluriel(n, 'phrase')} choisie${n > 1 ? 's' : ''} sur ${total}.` : 'Clique sur une phrase pour la choisir.'; verifier.disabled = n !== total; };
  const boutons = phrases.map(([texte]) => bouton(texte, e => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); compter(); }, 'phrase-copie', { 'aria-pressed': 'false' }));
  const verifier = bouton('Vérifier', () => {
    const trouvees = phrases.filter(([, p], i) => p && boutons[i].getAttribute('aria-pressed') === 'true').length;
    record('erreurs', trouvees, total);
    copie.replaceChildren(...phrases.map(([texte, pourquoi], i) => {
      const choisie = boutons[i].getAttribute('aria-pressed') === 'true';
      return el('div', { class: pourquoi ? `phrase-corrigee ${choisie ? 'juste' : 'faux'}` : 'phrase-corrigee' }, el('p', {}, texte),
        pourquoi ? el('p', { class: 'pourquoi' }, el('strong', {}, choisie ? 'Erreur trouvée. ' : 'Erreur manquée. '), pourquoi) : choisie ? el('p', { class: 'pourquoi' }, el('strong', {}, 'Cette phrase est juste. '), 'Tu peux l’écrire dans une copie.') : null);
    }));
    verifier.remove(); info.textContent = '';
    bilan.replaceChildren(el('p', { class: 'question' }, `${trouvees} erreur${trouvees > 1 ? 's' : ''} sur ${total}`), el('p', {}, trouvees === total ? 'Tu as l’œil. Relis tes propres copies de la même façon : nomme celui qui parle, vérifie ce qu’il soutient, et distingue les mots proches.' : 'Ces erreurs reviennent souvent dans les copies. Relis les corrections, puis recommence dans quelques jours.'),
      el('p', { class: 'suite' }, bouton('Recommencer', copieACorriger, 'bouton secondaire'), lien('fiche.html', 'Relire la fiche')));
    corps.scrollIntoView({ block: 'start' });
  }, 'bouton', { disabled: true });
  const copie = el('div', { class: 'copie-a-corriger' }, boutons);
  poser(el('p', { class: 'question' }, sujet), el('p', {}, 'Un élève a écrit ces huit phrases. Quatre contiennent une erreur qu’un correcteur relèverait : mauvaise attribution, contresens, mots confondus. Trouve-les.'), copie, info, el('p', { class: 'suite' }, verifier), bilan);
  compter();
}

function trier() {
  let genre = 'temps', index = 0;
  const GENRES = [['temps', 'Pour, contre, dépassement'], ['limite', 'Ce que dit l’auteur, sa limite'], ['position', 'Les auteurs par position']];
  function rendre() {
    const barre = choixDe('Type de tri', GENRES, genre, g => { genre = g; rendre(); });
    if (genre === 'temps') {
      const p = N.plans[index];
      return poser(barre, choixSujet(index, i => { index = i; rendre(); }), el('p', { class: 'question' }, p.sujet),
        el('p', {}, 'Sans l’aide des titres : quelles idées ouvrent la réflexion, lesquelles la contredisent, lesquelles permettent d’en sortir ?'),
        colonnes({ jeu: 'tri', rejouer: rendre, titres: ['Première réponse', 'Ce qui la contredit', 'Le dépassement'], cartes: p.parties.flatMap((x, i) => x.arguments.map(a => ({ texte: a.idee, col: i }))),
          bravo: el('div', { class: 'retour juste' }, el('strong', {}, 'Les trois parties. '), el('ol', { class: 'parties' }, p.parties.map(x => el('li', {}, x.titre)))) }));
    }
    if (genre === 'limite') {
      const lot = melanger(CENTRAUX).slice(0, 4);
      return poser(barre, el('p', {}, 'Une copie solide sait dire ce qu’un auteur soutient, puis ce qu’on peut lui répondre. Range chaque phrase du bon côté.'),
        colonnes({ jeu: 'tri', rejouer: rendre, titres: ['Ce que dit l’auteur', 'La limite de son idée'], cartes: lot.flatMap(a => [{ titre: a.court, texte: a.resume, col: 0 }, { titre: a.court, texte: a.limite, col: 1 }]),
          bravo: el('p', { class: 'retour juste' }, 'Pour t’entraîner encore, imagine ce que chaque auteur répondrait à sa limite.') }));
    }
    const cles = Object.keys(N.legende).filter(k => CENTRAUX.some(a => a.position === k));
    poser(barre, el('p', {}, 'Les couleurs sont les mêmes dans le cours, la fiche et la carte mentale.'),
      colonnes({ jeu: 'tri', rejouer: rendre, titres: cles.map(k => maj(N.legende[k])), cartes: CENTRAUX.map(a => ({ titre: a.court, texte: a.resume, col: cles.indexOf(a.position) })),
        bravo: el('p', { class: 'retour juste' }, 'Ces positions simplifient : un auteur a toujours une pensée plus nuancée que sa case. ', lien('auteurs.html', 'Voir les fiches')) }));
    corps.querySelectorAll('.bac').forEach((b, i) => b.classList.add(cles[i]));
  }
  rendre();
}

function puzzle() {
  const R = N.redaction;
  const jeux = [
    { nom: 'Une introduction', sujet: R.sujet, pieces: R.introduction, consigne: 'Remets dans l’ordre les cinq étapes de cette introduction.' },
    ...N.plans.map(p => ({ nom: p.sujet, sujet: p.sujet, consigne: 'Remets dans l’ordre le problème, les trois parties et la réponse.',
      pieces: [['Problème', maj(p.probleme)], ...p.parties.map((x, i) => [`Partie ${ROMAIN[i]}`, x.titre]), ['Réponse', maj(p.reponse)]] })),
  ];
  let j = 0;
  function rendre() {
    const jeu = jeux[j];
    let essais = 0;
    const info = el('p', { class: 'aide', role: 'status' }, 'Déplace les morceaux avec les flèches, ou fais glisser la poignée.');
    const bouger = (li, sens) => { const voisin = sens < 0 ? li.previousElementSibling : li.nextElementSibling; if (!voisin) return; sens < 0 ? voisin.before(li) : voisin.after(li); propre(); };
    const propre = () => ol.querySelectorAll('.bonne, .mauvaise').forEach(x => x.classList.remove('bonne', 'mauvaise'));
    const ol = el('ol', { class: 'puzzle' }, desordre(jeu.pieces).map(p => {
      const poignee = el('span', { class: 'poignee', 'aria-hidden': 'true' }, '⠿');
      const li = el('li', {}, poignee, el('div', { class: 'piece' }, p[1]), el('div', { class: 'fleches' },
        bouton('↑', e => { bouger(li, -1); e.currentTarget.focus(); }, 'fleche', { 'aria-label': 'Monter' }), bouton('↓', e => { bouger(li, 1); e.currentTarget.focus(); }, 'fleche', { 'aria-label': 'Descendre' })));
      li.piece = p;
      poignee.addEventListener('pointerdown', e => { if (li.classList.contains('fixe')) return; e.preventDefault(); poignee.setPointerCapture(e.pointerId); li.classList.add('glisse'); });
      poignee.addEventListener('pointermove', e => {
        if (!li.classList.contains('glisse')) return;
        const autre = [...ol.children].find(x => { const r = x.getBoundingClientRect(); return x !== li && e.clientY > r.top && e.clientY < r.bottom; });
        if (!autre) return;
        const r = autre.getBoundingClientRect(), descend = li.compareDocumentPosition(autre) & 4;
        if (descend ? e.clientY > r.top + r.height / 2 : e.clientY < r.top + r.height / 2) { // On déplace les voisins, pas la carte tenue : sinon le navigateur lâche le glissement.
          while (descend ? li.nextElementSibling && li.previousElementSibling !== autre : li.nextElementSibling !== autre) descend ? li.before(li.nextElementSibling) : li.after(li.previousElementSibling);
          propre(); }
      });
      const lacher = () => li.classList.remove('glisse');
      poignee.addEventListener('pointerup', lacher); poignee.addEventListener('pointercancel', lacher);
      return li;
    }));
    const verifier = bouton('Vérifier l’ordre', () => {
      essais++;
      const justes = [...ol.children].filter((li, i) => { const ok = li.piece === jeu.pieces[i]; li.classList.toggle('bonne', ok); li.classList.toggle('mauvaise', !ok); return ok; }).length;
      if (essais === 1) record('puzzle', justes, jeu.pieces.length);
      if (justes < jeu.pieces.length) { info.textContent = `${justes} sur ${jeu.pieces.length} à la bonne place. Cherche ce qui doit venir avant, ou après.`; return; }
      [...ol.children].forEach(li => { li.classList.add('fixe'); li.querySelector('.fleches').remove(); li.querySelector('.piece').prepend(el('strong', { class: `nom-piece coul-${COULEUR[li.piece[0]] || 'idee'}` }, li.piece[0])); });
      info.textContent = 'C’est le bon ordre. Voici le nom de chaque étape.';
      verifier.replaceWith(j < jeux.length - 1 ? bouton('Puzzle suivant', () => { j++; rendre(); }) : lien('#', 'Tous les exercices'));
    });
    poser(el('label', { class: 'sujet' }, 'Puzzle ', el('select', { onchange: e => { j = +e.target.value; rendre(); } }, jeux.map((x, i) => el('option', { value: i, selected: i === j }, x.nom)))),
      el('p', { class: 'question' }, jeu.sujet), el('p', {}, jeu.consigne), info, ol, el('p', { class: 'suite' }, verifier));
  }
  rendre();
}

function ecrireIci() {
  const R = N.redaction;
  const CONSEILS = {
    'Accroche': 'Une situation concrète qui amène le sujet, sans « de tout temps ».', 'Définitions': 'Définis les mots du sujet, pas tous les mots.', 'Paradoxe': 'Une idée semble vraie, et pourtant l’idée contraire aussi.',
    'Problématique': 'Une seule question, qui ne répète pas le sujet.', 'Annonce du plan': 'Trois étapes qui s’enchaînent.',
    'Idée': 'Une phrase qui répond au sujet. Pas encore d’auteur.', 'Argument': 'Pourquoi est-ce vrai ? « En effet… »', 'Référence': 'Un auteur, une œuvre, son raisonnement, puis une citation courte.', 'Exemple': 'Un cas précis, que tu analyses.', 'Retour au sujet': 'Ce que le paragraphe a montré. « Donc… »',
  };
  let quoi = 'introduction';
  function rendre() {
    const pieces = R[quoi], cleTexte = `texte-${quoi}`;
    const titre = quoi === 'introduction' ? 'mon introduction' : 'mon paragraphe';
    const compte = el('span', { class: 'compte' });
    const compter = () => { const n = (texte.value.match(/[\p{L}\p{N}]+/gu) || []).length; compte.textContent = pluriel(n, 'mot'); comparer.disabled = n < 15; };
    const texte = el('textarea', { rows: 14, 'data-cle': cleTexte, 'aria-label': maj(titre), placeholder: 'Écris ici. Ton texte est enregistré au fur et à mesure.', oninput: () => { ecrire(cleTexte, texte.value); compter(); } });
    texte.value = lire(cleTexte) || '';
    const reperes = el('ul', { class: 'reperes' }, pieces.map(([nom]) => el('li', { class: `coul-${COULEUR[nom]}` }, el('label', {}, el('input', { type: 'checkbox' }), el('span', {}, el('strong', {}, nom), el('small', {}, CONSEILS[nom]))))));
    const corrige = el('section', { class: 'corrige', hidden: true }, el('h2', {}, 'L’exemple corrigé'), el('p', {}, 'Compare la structure, pas les mots. Retrouves-tu chaque étape dans ton texte ? Coche dans les repères ce qui s’y trouve vraiment.'),
      pieces.map(([nom, t]) => el('p', { class: `bout coul-${COULEUR[nom]}` }, el('strong', {}, nom), t)));
    const comparer = bouton('Comparer avec l’exemple corrigé', () => { corrige.hidden = false; corrige.scrollIntoView({ block: 'start' }); });
    const copier = bouton('Copier mon texte', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(texte.value); } catch { texte.select(); document.execCommand('copy'); } b.textContent = 'Copié'; setTimeout(() => { b.textContent = 'Copier mon texte'; }, 1500); }, 'bouton secondaire');
    poser(choixDe('Exercice', [['introduction', 'Une introduction'], ['paragraphe', 'Un paragraphe']], quoi, q => { quoi = q; rendre(); }),
      el('p', { class: 'question' }, R.sujet), quoi === 'paragraphe' ? el('p', {}, `Rédige un seul paragraphe. L’exemple corrigé traite ceci : ${R.titreParagraphe.replace(/^Un paragraphe \((.*)\)$/, '$1')}, « ${pieces[0][1].replace(/\.$/, '')} ».`) : null,
      el('div', { class: 'atelier' }, el('div', {}, texte, el('p', { class: 'suite' }, comparer, copier, compte)), el('aside', {}, el('h2', {}, 'Repères'), reperes)), corrige);
    compter();
  }
  rendre();
}

/* ---------- Écouter et raconter ---------- */
function expliquer() {
  const sujets = [
    { nom: N.nom, points: [['Définition', N.definition], ['Problème', N.probleme], ...N.chapitres.map(c => [c.titre, c.reponse])], page: 'cours.html' },
    ...CENTRAUX.map(a => ({ nom: a.court, points: [['Son problème', a.probleme], ['Sa thèse', a.these], ['Son argument', a.fiche.argument], ['Une citation', a.citation], ['Une limite', a.limite]].filter(x => x[1]), page: `auteurs.html#${a.id}` })),
    ...N.distinctions.map(([t, d]) => ({ nom: t, points: t.split(' / ').length === d.split(' / ').length ? t.split(' / ').map((x, i) => [x, d.split(' / ')[i]]) : [[t, d]], page: 'fiche.html' })),
  ];
  let k = 0, mode = 'voix';
  function rendre() {
    nettoyer?.();
    const s = sujets[k], cle5 = `raconte-${k}`;
    const bilan = el('section', { class: 'corrige', hidden: true }, el('h2', {}, 'L’as-tu dit ?'), el('p', {}, 'Coche ce que ton explication contenait. Ce qui reste est à revoir.'),
      el('ul', { class: 'reperes' }, s.points.map(([a, b]) => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), el('span', {}, el('strong', {}, a), el('small', {}, b)))))),
      el('p', { class: 'suite' }, bouton('Un autre sujet au hasard', () => { let n; do n = Math.floor(Math.random() * sujets.length); while (n === k); k = n; rendre(); }), lien(s.page, 'Relire')));
    const montrer = () => { bilan.hidden = false; voirAvant(bilan); };
    let exercice;
    if (mode === 'voix') {
      let reste = 60, minuterie;
      const cadran = el('p', { class: 'cadran', role: 'timer' }, '60');
      const arret = () => { clearInterval(minuterie); minuterie = null; };
      nettoyer = arret;
      const go = bouton('Commencer', () => {
        if (minuterie) { arret(); go.textContent = 'Recommencer'; montrer(); return; }
        reste = 60; cadran.textContent = reste; bilan.hidden = true; go.textContent = 'J’ai fini';
        const depart = Date.now();
        minuterie = setInterval(() => { reste = Math.max(0, 60 - Math.floor((Date.now() - depart) / 1000)); cadran.textContent = reste; if (!reste) { arret(); go.textContent = 'Recommencer'; montrer(); } }, 200);
      });
      exercice = el('div', { class: 'parole' }, cadran, el('p', {}, 'Parle à voix haute, comme à un camarade qui a séché le cours. Pas de notes, des phrases simples, un exemple.'), el('p', { class: 'suite' }, go));
    } else {
      nettoyer = null;
      const compte = el('span', { class: 'compte', role: 'status' });
      const texte = el('textarea', { rows: 7, 'data-cle': cle5, 'aria-label': 'Mon explication', placeholder: 'Cinq phrases au maximum', oninput: () => { ecrire(cle5, texte.value); compter(); } });
      const compter = () => { const n = texte.value.split(/[.!?…]+(?:\s|$)/).filter(x => x.trim()).length; compte.textContent = `${pluriel(n, 'phrase')} sur 5`; compte.classList.toggle('trop', n > 5); };
      texte.value = lire(cle5) || '';
      exercice = el('div', {}, el('p', {}, 'Explique en cinq phrases au maximum, comme à un camarade qui a séché le cours.'), texte, el('p', { class: 'suite' }, bouton('J’ai fini', montrer), compte));
      compter();
    }
    poser(choixDe('Façon de faire', [['voix', 'À voix haute'], ['ecrit', 'À l’écrit']], mode, m => { mode = m; rendre(); }),
      el('label', { class: 'sujet' }, 'Sujet ', el('select', { onchange: e => { k = +e.target.value; rendre(); } },
        el('optgroup', { label: 'La notion' }, el('option', { value: 0, selected: !k }, N.nom)),
        el('optgroup', { label: 'Les auteurs' }, CENTRAUX.map((a, i) => el('option', { value: i + 1, selected: k === i + 1 }, a.court))),
        el('optgroup', { label: 'Les distinctions' }, N.distinctions.map(([t], i) => el('option', { value: i + 1 + CENTRAUX.length, selected: k === i + 1 + CENTRAUX.length }, t))))),
      el('p', { class: 'question' }, `Explique : ${s.nom}`), exercice, bilan);
  }
  rendre();
}

/* ---------- Menu et navigation ---------- */
const GROUPES = [
  { nom: 'Voir et comparer', couleur: 'ciel', jeux: [
    ['comparer', 'Comparateur d’auteurs', 'Deux ou trois auteurs côte à côte : problème, thèse, citation, limite', comparer],
    ['carte.html', 'Carte mentale', 'Ouvre les branches une à une, avec un lien vers le cours'],
    ['reconstruire', 'Reconstruire la carte', 'Remets les idées des philosophes sur les bonnes branches', reconstruire]] },
  { nom: 'Se tester', couleur: 'sauge', jeux: [
    ['flashcards', 'Flashcards', 'Questions, citations, auteurs, définitions, à trier en « à revoir » et « acquis »', flashcards],
    ['../reviser.html', 'Réviser au bon moment', 'Tes cartes de toutes les notions, le jour où tu risques de les oublier'],
    ['quiz', 'Quiz mélangé', 'Dix questions variées, corrigées une à une', quiz],
    ['trous', 'Texte à trous', 'Les phrases clés du cours, à compléter mot par mot', trous],
    ['vrai-faux', 'Vrai, faux ou piège ?', 'Dix affirmations, avec ou sans chrono', vraiFaux],
    ['paires', 'Les paires', 'Relie chaque auteur à son idée, son œuvre ou sa limite', paires],
    ['fiche.html', 'Fiche à trous', 'Ouvre la fiche, puis appuie sur « À trous » en bas']] },
  { nom: 'Construire une dissertation', couleur: 'ocre', jeux: [
    ['problematiser', 'Trouver le problème', 'Repère les deux idées qui se contredisent, puis formule la question', problematiser],
    ['plan', 'Construire le plan', 'Place les arguments et les auteurs en I, II ou III', construirePlan],
    ['progressif', 'Plan progressif', 'Choisis une partie, découvre ses arguments, puis la suivante', planProgressif],
    ['erreurs', 'Copie à corriger', 'Quatre erreurs se cachent dans cette copie', copieACorriger],
    ['puzzle', 'Puzzle de dissertation', 'Remets une introduction ou un plan dans l’ordre', puzzle],
    ['tri', 'Tri de cartes', 'Pour, contre, dépassement ; thèse et limite ; positions des auteurs', trier],
    ['repliques', 'Qui répond à qui ?', 'Trouve l’objection qui vise le bon argument', repliques],
    ['ecrire', 'Bac à sable', 'Écris une introduction ou un paragraphe, puis compare', ecrireIci]] },
  { nom: 'Écouter et raconter', couleur: 'lilas', jeux: [
    ['expliquer', 'Explique-le en 60 secondes', 'À voix haute ou en cinq phrases', expliquer],
    ['cours-allege.html', 'Écouter le cours', 'Ouvre le cours allégé, puis appuie sur « Écouter » en bas']] },
];
const JEUX = GROUPES.flatMap(g => g.jeux.map(j => ({ id: j[0], nom: j[1], texte: j[2], lancer: j[3], groupe: g })));
const adresse = j => j.lancer ? `#${j.id}` : j.id;

menu.append(el('a', { href: '#', 'data-id': '' }, 'Tous les exercices'), ...GROUPES.flatMap(g => [el('span', { class: 'groupe' }, g.nom), ...g.jeux.filter(j => j[3]).map(j => el('a', { href: `#${j[0]}`, 'data-id': j[0], class: 'sous' }, j[1]))]));

function accueil() {
  const r = lire('records') || {}, cartes = lire('cartes') || {};
  const acquis = Object.values(cartes).filter(x => x === 'su').length;
  zone.replaceChildren(el('header', {}, el('h1', {}, 'S’entraîner'), el('p', { class: 'chapeau' }, `${N.nom}. On comprend mieux en essayant de formuler soi-même qu’en relisant. Choisis selon ta façon de retenir.`)),
    ...GROUPES.map(g => el('section', { class: `groupe-jeux g-${g.couleur}` }, el('h2', {}, g.nom), el('ul', {}, g.jeux.map(([id, nom, texte, f]) => el('li', {}, el('a', { href: f ? `#${id}` : id }, el('strong', {}, nom), el('span', {}, texte),
      id === 'flashcards' && acquis ? el('em', {}, `${acquis} acquise${acquis > 1 ? 's' : ''}`) : r[id] && !['problematiser'].includes(id) ? el('em', {}, `Meilleur score : ${r[id][0]} / ${r[id][1]}`) : r[id] ? el('em', {}, 'Déjà fait') : null)))))),
    el('p', { class: 'aide' }, window.Compte.phrase('Tes scores et tes textes'), ' ', lien('../mon-espace.html', 'Voir tous mes progrès')));
}
function aller() {
  nettoyer?.(); nettoyer = null;
  const [, id, option] = /^#([a-z-]+?)(?:-(\d))?$/.exec(location.hash) || [];
  const jeu = JEUX.find(j => j.lancer && j.id === id);
  menu.querySelectorAll('a').forEach(a => a.dataset.id === (jeu?.id || '') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${jeu ? jeu.nom : 'S’entraîner'} – ${N.nom} – Bac Philo`;
  if (!jeu) { accueil(); scrollTo(0, 0); return; }
  corps = el('div', { class: 'corps-jeu' });
  const titre = el('h1', { tabindex: -1 }, el('span', {}, jeu.nom));
  zone.replaceChildren(el('header', { class: `g-${jeu.groupe.couleur}` }, el('a', { class: 'revenir', href: '#' }, '← Tous les exercices'), titre), corps);
  jeu.lancer(option);
  scrollTo(0, 0); titre.focus({ preventScroll: true });
}
addEventListener('hashchange', aller);
aller();
addEventListener('storage', e => { // changé dans un autre onglet, ou sur un autre appareil (compte.js)
  const nom = e.key?.startsWith(cle('')) && e.key.slice(cle('').length);
  if (!nom) return;
  memoire[nom] = null;
  const zoneTexte = zone.querySelector(`[data-cle="${nom}"]`);
  if (zoneTexte && zoneTexte.value !== (lire(nom) || '')) zoneTexte.value = lire(nom) || '';
  if (!menu.querySelector('[aria-current]')?.dataset.id) accueil();
});
})();
