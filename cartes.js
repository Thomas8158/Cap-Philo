// Les cartes à retenir et les questions de quiz d'une notion, à partir de son donnees.js. Partagé par jeux.js et reviser.js.
// Les numéros des cartes (q0, c-platon…) ne doivent jamais changer de sens : les résultats des élèves y sont attachés. construire/suivi.py suit la même règle.
(() => {
const { el } = window.Site;
const melanger = t => { const r = [...t]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const point = s => /[?!…]$/.test(s) ? s : s.replace(/[.\s]*$/, '.');

const auteurs = N => N.auteurs.map(a => ({
  ...a, court: a.fiche?.nom || a.nom, position: a.fiche?.position || a.position,
  oeuvre: a.fiche?.oeuvre || '', citation: a.citation || (/^[«A-Z].*[»”)]/.test(a.fiche?.citation || '') && a.fiche.citation.includes('«') ? a.fiche.citation : ''),
  resume: a.fiche?.these || a.these, limite: a.fiche?.limite || a.limite,
}));

/* ---------- Le paquet de cartes ---------- */
function paquet(N) {
  const tous = auteurs(N);
  return [
    { id: 'n0', type: 'Définitions', recto: `Comment définir ${N.nom[0].toLowerCase() + N.nom.slice(1)} ?`, verso: [el('p', {}, N.definition), el('p', {}, 'Le problème : ' + N.probleme)], lien: ['cours.html', 'Relire le cours'] },
    ...N.tests.map((x, i) => ({ id: `q${i}`, type: 'Questions', recto: x.q, verso: [el('p', {}, x.r)], lien: [`cours.html#${x.chapitre}`, 'Relire le chapitre'] })),
    ...tous.filter(a => a.citation).map(a => ({ id: `c-${a.id}`, type: 'Citations', recto: a.citation, cite: true, verso: [el('p', {}, el('strong', {}, a.nom), a.source || a.oeuvre ? ` (${a.source || a.oeuvre})` : ''), el('p', {}, 'Ce qui est en jeu : ' + a.these)], lien: [`auteurs.html#${a.id}`, 'Voir sa fiche'] })),
    ...tous.filter(a => a.fiche).map(a => ({ id: `a-${a.id}`, type: 'Auteurs', recto: `Que soutient ${a.court} dans ce cours ?`, verso: [el('p', {}, el('strong', {}, a.resume), ' ', a.fiche.argument), el('p', {}, 'À discuter : ' + a.limite)], lien: [`auteurs.html#${a.id}`, 'Voir sa fiche'] })),
    ...N.distinctions.map(([t, d], i) => { const m = t.split(' / '), r = d.split(' / '); return { id: `d${i}`, type: 'Définitions', recto: `${m.join(' / ')} : quelle différence ?`, verso: m.length === r.length ? m.map((x, j) => el('p', {}, el('strong', {}, x + ' : '), r[j])) : [el('p', {}, d)], lien: ['fiche.html', 'Voir la fiche'] }; }),
  ];
}
/* Une carte qui se retourne. `apres(retournee)` est appelé à chaque fois. */
function dessiner(c, apres, notion) {
  const verso = el('span', { class: 'face verso', 'aria-hidden': 'true' }, c.verso.map(p => el('span', { class: 'para' }, ...p.cloneNode(true).childNodes)));
  const recto = el('span', { class: `face recto${c.cite ? ' cite' : ''}` }, el('small', {}, [notion, c.type === 'Citations' ? 'Qui a écrit cela, et pourquoi ?' : c.type].filter(Boolean).join(' · ')), c.recto);
  const carte = el('button', { type: 'button', class: 'carte-memo', onclick: () => { const t = carte.classList.toggle('tournee'); verso.setAttribute('aria-hidden', String(!t)); recto.setAttribute('aria-hidden', String(t)); apres(t); } }, recto, verso);
  return carte;
}

/* ---------- Les questions d'un quiz ----------
   { genre, consigne, question, options: [textes], juste: rang, pourquoi: [paragraphes], lien, carte } */
function questions(N) {
  const tous = auteurs(N), centraux = tous.filter(a => a.fiche), sortie = [];
  const autres = (liste, a, k, champ) => melanger(liste.filter(x => x !== a && x[champ] && x[champ] !== a[champ])).filter((x, i, t) => t.findIndex(y => y[champ] === x[champ]) === i).slice(0, k);
  const ajouter = (genre, consigne, question, bonne, fausses, pourquoi, lien, carte) => {
    const options = melanger([bonne, ...fausses]);
    if (fausses.length) sortie.push({ genre, consigne, question, options, juste: options.indexOf(bonne), pourquoi: [pourquoi].flat().filter(Boolean), lien, carte });
  };
  const fiche = a => [`auteurs.html#${a.id}`, 'Voir sa fiche'];
  for (const a of tous.filter(x => x.citation && !x.citation.includes(x.court)))
    ajouter('Citation', 'Qui a écrit cela ?', a.citation, a.court, autres(tous, a, 3, 'court').map(x => x.court), [`${a.nom}${a.source || a.oeuvre ? `, ${a.source || a.oeuvre}` : ''}.`.replace(/\.\.$/, '.'), `Ce qui est en jeu : ${a.these}`], fiche(a), `c-${a.id}`);
  for (const a of centraux) {
    ajouter('Thèse', `Que soutient ${a.court} ?`, '', a.resume, autres(centraux, a, 3, 'resume').map(x => x.resume), a.fiche.argument || a.these, fiche(a), `a-${a.id}`);
    if (a.limite) ajouter('Objection', `Quelle objection vise ${a.court} ?`, `Sa thèse : ${a.resume}`, a.limite, autres(centraux, a, 2, 'limite').map(x => x.limite), 'Les autres objections sont valables, mais elles visent un autre auteur. Dans une copie, la limite d’un auteur prépare la partie suivante.', fiche(a), `a-${a.id}`);
  }
  N.distinctions.forEach(([t, d], i) => {
    const m = t.split(' / '), r = d.split(' / ');
    if (m.length !== r.length) return;
    const k = Math.floor(Math.random() * m.length);
    ajouter('Distinction', 'Quel mot correspond à cette définition ?', r[k], m[k], m.filter((_, j) => j !== k), m.map((x, j) => `${x} : ${point(r[j])}`), ['fiche.html', 'Voir la fiche'], `d${i}`);
  });
  for (const q of N.vraiFaux) {
    const oui = /\?$/.test(q.texte);
    sortie.push({ genre: q.piege ? 'Piège' : 'Vrai ou faux', consigne: oui ? 'Oui ou non ?' : 'Vrai ou faux ?', question: q.texte, options: oui ? ['Oui', 'Non'] : ['Vrai', 'Faux'], juste: q.vrai ? 0 : 1, pourquoi: [q.pourquoi], lien: ['cours.html', 'Relire le cours'] });
  }
  for (const d of N.duels.filter(x => x.reponses)) {
    const k = Math.floor(Math.random() * 2);
    ajouter('Duel', `${d.question} Qui répondrait cela ?`, d.reponses[k], d.noms[k], [d.noms[1 - k]], d.noms.map((n, j) => `${n} : ${d.reponses[j]}`), ['entrainement.html#comparer', 'Comparer ces auteurs']);
  }
  N.chapitres.forEach((c, i) => ajouter('Chapitre', 'Quelle réponse le cours propose-t-il ?', c.titre, c.reponse, melanger(N.chapitres.filter((_, j) => j !== i)).slice(0, 2).map(x => x.reponse), c.points.slice(0, 2), [`cours.html#${c.id}`, 'Relire le chapitre']));
  return sortie;
}
/* Un quiz varié : jamais deux fois de suite le même genre quand on peut l'éviter, ni deux questions sur la même carte. */
function composer(reserve, combien) {
  const genres = new Map(), pris = [], cartes = new Set();
  for (const q of melanger(reserve)) { if (!genres.has(q.genre)) genres.set(q.genre, []); genres.get(q.genre).push(q); }
  const libre = x => !pris.includes(x) && !(x.carte && cartes.has(`${x.notion}/${x.carte}`)), prendre = q => { pris.push(q); if (q.carte) cartes.add(`${q.notion}/${q.carte}`); };
  while (pris.length < combien) {
    const avant = pris.length;
    for (const g of melanger([...genres.keys()])) {
      if (pris.length === combien || (g === pris.at(-1)?.genre && genres.size > 1)) continue;
      const q = genres.get(g).find(libre);
      if (q) prendre(q);
    }
    if (pris.length === avant) { // il ne reste que des questions du même genre que la dernière : mieux vaut deux de suite qu'un quiz trop court
      const q = [...genres.values()].flat().find(libre);
      if (!q) break;
      prendre(q);
    }
  }
  return pris;
}
/* Pose les questions dans `zone`. `rate(question)` quand la réponse est fausse, `finir(points, erreurs)` à la fin. */
function jouer(zone, liste, { rate, finir, nom = () => '', lien = x => x }) {
  let i = 0, points = 0; const erreurs = [];
  function poser() {
    if (i === liste.length) return finir(points, erreurs);
    const q = liste[i], suite = el('div');
    const boutons = q.options.map((o, k) => el('button', { type: 'button', class: 'jeton', onclick: () => {
      const ok = k === q.juste;
      if (ok) points++; else { erreurs.push([[q.consigne, q.question].filter(Boolean).join(' '), q.options[q.juste]]); rate?.(q); }
      boutons.forEach(b => { b.disabled = true; }); boutons[q.juste].classList.add('bonne'); if (!ok) boutons[k].classList.add('mauvaise');
      const suivante = el('button', { type: 'button', class: 'bouton', onclick: () => { i++; poser(); } }, i + 1 < liste.length ? 'Suivante' : 'Voir mon score');
      suite.replaceChildren(el('div', { class: `retour ${ok ? 'juste' : 'faux'}`, role: 'status' }, el('strong', {}, ok ? 'Exact.' : `Pas tout à fait. La bonne réponse : ${point(q.options[q.juste])}`), q.pourquoi.map(p => el('p', {}, p)), !ok && q.carte ? el('p', { class: 'note-carte' }, 'Cette carte revient dans tes révisions de demain.') : null),
        el('p', { class: 'suite' }, suivante, el('a', { href: lien(q.lien[0], q), target: '_blank' }, `${q.lien[1]} (nouvel onglet)`)));
      suivante.focus({ preventScroll: true });
      const r = suite.getBoundingClientRect(); if (r.bottom > innerHeight) suite.scrollIntoView({ block: r.height > innerHeight - 160 ? 'start' : 'nearest' });
    } }, o));
    zone.replaceChildren(el('p', { class: 'avancement' }, [`Question ${i + 1} sur ${liste.length}`, nom(q), q.genre].filter(Boolean).join(' · ')), el('p', { class: q.question ? 'aide' : 'question' }, q.consigne), ...(q.question ? [el('p', { class: `question${q.genre === 'Citation' ? ' cite' : ''}` }, q.question)] : []), el('div', { class: 'reponses' }, boutons), suite);
  }
  poser();
}

window.Cartes = { auteurs, paquet, dessiner, questions, composer, jouer, melanger };
})();
