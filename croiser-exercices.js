// Exercices sur les croisements. Les contenus viennent de donnees/croisements.js (fabriqué par construire/croiser.py).
(() => {
const { el, NOTIONS, lire } = window.Site, { croisements: TOUS, sujets: SUJETS } = window.CROISER;
const zone = document.getElementById('jeu');

/* ---------- Outils ---------- */
const bouton = (texte, onclick, classe = 'bouton', plus = {}) => el('button', { type: 'button', class: classe, onclick, ...plus }, texte);
const melanger = t => { const r = [...t]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const minuscule = s => s[0].toLowerCase() + s.slice(1);
const paire = c => `${NOTIONS[c.a]} et ${minuscule(NOTIONS[c.b])}`;
const enumerer = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
const adresse = c => `croisements/${c.id}.html`;
const retour = (ok, titre, ...suite) => el('div', { class: `retour ${ok ? 'juste' : 'faux'}`, role: 'status' }, el('strong', {}, titre), ...suite);
const voirAvant = n => { const r = n.getBoundingClientRect(); if (r.height > innerHeight - 160) n.scrollIntoView({ block: 'start' }); else if (r.bottom > innerHeight) n.scrollIntoView({ block: 'nearest' }); };

// Un résultat par croisement et par étape, rangé avec la première des deux notions : { 'travail/probleme': 'su' }.
const memoire = {};
const resultats = n => lire(`jeux:${n}/croiser`) || memoire[n] || {};
function noter(c, etape, ok) {
  memoire[c.a] = { ...resultats(c.a), [`${c.b}/${etape}`]: ok ? 'su' : 'revoir' };
  try { localStorage.setItem(`jeux:${c.a}/croiser`, JSON.stringify(memoire[c.a])); document.dispatchEvent(new Event('sauvegarde')); } catch { /* navigation privée */ }
}
const etat = (c, etape) => resultats(c.a)[`${c.b}/${etape}`];

/* ---------- Une série de questions ---------- */
let corps;
function page(titre, consigne, ...contenu) {
  corps = el('div', { class: 'corps-jeu' }, ...contenu);
  const h1 = el('h1', { tabindex: '-1' }, titre);
  zone.replaceChildren(el('header', {}, location.hash.length > 1 ? el('p', { class: 'fil-croisement' }, el('a', { href: '#' }, 'Tous les exercices')) : null, h1, el('p', { class: 'note' }, consigne)), corps);
  document.title = `${titre} – Bac Philo`;
  return h1;
}
/* Chaque question reçoit « suite(juste, titre de la question, correction) » et l'appelle une fois répondue. */
function serie(titre, consigne, questions, relancer) {
  let i = 0, points = 0; const erreurs = [];
  const h1 = page(titre, consigne);
  function poser() {
    if (i === questions.length) return finir();
    const [contenu, brancher] = questions[i], reponse = el('div');
    corps.replaceChildren(questions.length > 1 ? el('p', { class: 'avancement' }, `Question ${i + 1} sur ${questions.length} · ${points} ${points > 1 ? 'bonnes réponses' : 'bonne réponse'}`) : '', ...contenu, reponse);
    brancher((ok, rappel, ...correction) => {
      if (ok) points++; else erreurs.push(rappel);
      const suivant = bouton(i + 1 < questions.length ? 'Continuer' : 'Voir le bilan', () => { i++; poser(); h1.scrollIntoView({ block: 'nearest' }); });
      reponse.replaceChildren(retour(ok, ok ? 'Exact.' : 'Pas tout à fait.', ...correction), el('p', { class: 'suite' }, suivant));
      suivant.focus({ preventScroll: true }); voirAvant(reponse);
    });
  }
  function finir() {
    corps.replaceChildren(el('div', { class: 'fin' }, el('p', { class: 'score' }, `${points} / ${questions.length}`),
      el('p', {}, points === questions.length ? 'Sans faute.' : 'Relis les corrections : c’est là que l’on apprend le plus.')),
      ...(erreurs.length ? [el('section', { class: 'a-revoir' }, el('h2', {}, 'À revoir'), el('dl', {}, erreurs.map(([a, b, lien]) => [el('dt', {}, a), el('dd', {}, b, lien ? [' ', el('a', { href: lien[0] }, lien[1])] : null)])))] : []),
      el('p', { class: 'suite' }, bouton('Recommencer', relancer), el('a', { href: '#' }, 'Tous les exercices')));
    h1.focus({ preventScroll: true }); h1.scrollIntoView({ block: 'nearest' });
  }
  poser();
  return h1;
}
/* Des réponses à choix unique. */
function choisir(options, estJuste, repondre) {
  const boutons = options.map(o => bouton(o.texte ?? o, () => {
    boutons.forEach((b, i) => { b.disabled = true; if (estJuste(options[i])) b.classList.add('bonne'); });
    if (!estJuste(o)) boutons[options.indexOf(o)].classList.add('mauvaise');
    repondre(estJuste(o), o);
  }, 'jeton'));
  return el('div', { class: 'reponses' }, boutons);
}
/* Plusieurs réponses à cocher, puis « Vérifier ». */
function cocher(options, repondre) {
  const pris = new Set();
  const boutons = options.map(([v, texte]) => bouton(texte, e => {
    pris.has(v) ? pris.delete(v) : pris.add(v);
    e.currentTarget.setAttribute('aria-pressed', String(pris.has(v))); verifier.disabled = !pris.size;
  }, 'puce', { 'aria-pressed': 'false' }));
  const verifier = bouton('Vérifier', () => { boutons.forEach(b => { b.disabled = true; }); verifier.remove(); repondre(pris, (v, classe) => boutons[options.findIndex(o => o[0] === v)].classList.add(classe)); }, 'bouton', { disabled: true });
  return el('div', {}, el('div', { class: 'choix-jeu' }, boutons), el('p', { class: 'suite' }, verifier));
}

/* ---------- Les cinq exercices ---------- */
function reperer([sujet, notions, aides, pourquoi]) {
  const lieu = el('div'), noms = l => enumerer(l.map(n => minuscule(NOTIONS[n])));
  return [[el('p', { class: 'question' }, sujet), el('p', { class: 'aide' }, notions.length > 1 ? `Ce sujet met en jeu ${notions.length} notions. Lesquelles ?` : 'Quelle notion est au centre de ce sujet ?'), lieu], suite => {
    lieu.append(cocher(Object.entries(NOTIONS), (pris, marquer) => {
      const manque = notions.filter(n => !pris.has(n)), trop = [...pris].filter(n => !notions.includes(n) && !aides.includes(n));
      notions.forEach(n => marquer(n, 'bonne')); trop.forEach(n => marquer(n, 'mauvaise'));
      const utiles = [...pris].filter(n => aides.includes(n));
      suite(!manque.length && !trop.length, [sujet, `${NOTIONS[notions[0]]}${notions[1] ? ` et ${minuscule(NOTIONS[notions[1]])}` : ''}. ${pourquoi}`],
        el('p', {}, pourquoi), manque.length ? el('p', {}, `Il manquait ${noms(manque)}.`) : null, trop.length ? el('p', {}, `Hors du sujet, sauf à le détourner : ${noms(trop)}.`) : null,
        el('p', {}, `${utiles.length ? `Tu as pensé à ${noms(utiles)} : c’est utile pour répondre, pas pour comprendre la question. ` : ''}Peuvent aider : ${noms(aides)}.`));
    }));
  }];
}
function relier(c) {
  const proches = TOUS.filter(x => x !== c && [x.a, x.b].some(n => n === c.a || n === c.b));
  const options = melanger([c, ...melanger(proches).slice(0, 3)]).map(x => ({ x, texte: x.question })), lieu = el('div');
  return [[el('p', { class: 'question' }, paire(c)), el('p', { class: 'aide' }, 'Quelle question oblige à penser les deux ensemble ?'), lieu], suite => {
    lieu.append(choisir(options, o => o.x === c, (ok, o) => {
      noter(c, 'lien', ok);
      suite(ok, [paire(c), c.question, [adresse(c), 'Relire ce croisement']], el('p', {}, c.lien), ok ? null : el('p', {}, `Ta réponse relie plutôt ${minuscule(NOTIONS[o.x.a])} et ${minuscule(NOTIONS[o.x.b])}.`), el('p', {}, el('strong', {}, 'À ne pas confondre. '), c.difference));
    }));
  }];
}
function problematiser(c) {
  const options = melanger([{ texte: c.probleme, juste: true, pourquoi: 'Elle garde les deux notions et montre ce qui les oppose : on ne peut pas y répondre d’un mot.' }, ...c.faux.map(([texte, pourquoi]) => ({ texte, pourquoi }))]), lieu = el('div');
  return [[el('p', { class: 'question' }, c.sujet), el('p', { class: 'aide' }, 'Quelle problématique ferait avancer la réflexion ?'), lieu], suite => {
    lieu.append(choisir(options, o => o.juste, (ok, o) => {
      noter(c, 'probleme', ok);
      suite(ok, [c.sujet, c.probleme, [adresse(c), 'Relire ce croisement']], el('dl', { class: 'raisons' }, [o, ...options.filter(x => x !== o)].map(x => [el('dt', {}, x.texte), el('dd', {}, x.pourquoi)])));
    }));
  }];
}
function appeler(c) {
  const siens = c.auteurs.map(a => a[0]), notions = [c.a, c.b]; // un auteur utile à ces notions n'est jamais compté faux
  const ailleurs = [...new Set(TOUS.filter(x => !notions.includes(x.a) && !notions.includes(x.b)).flatMap(x => x.auteurs.map(a => a[0])))].filter(n => !siens.includes(n) && !c.autres.includes(n) && TOUS.every(x => !(notions.includes(x.a) || notions.includes(x.b)) || x.auteurs.every(a => a[0] !== n)));
  const noms = melanger([...siens, ...melanger(ailleurs).slice(0, 4)]), lieu = el('div');
  return [[el('p', { class: 'question' }, c.sujet), el('p', { class: 'aide' }, `Coche les ${siens.length} auteurs que nos cours permettent d’appeler ici.`), lieu], suite => {
    lieu.append(cocher(noms.map(n => [n, n]), (pris, marquer) => {
      const trop = [...pris].filter(n => !siens.includes(n)), manque = siens.filter(n => !pris.has(n)), ok = !trop.length && !manque.length;
      siens.forEach(n => marquer(n, 'bonne')); trop.forEach(n => marquer(n, 'mauvaise')); noter(c, 'auteurs', ok);
      suite(ok, [c.sujet, enumerer(siens) + '.', [adresse(c), 'Relire ce croisement']], el('dl', { class: 'raisons' }, c.auteurs.map(([nom, idee, lien]) => [el('dt', {}, nom), el('dd', {}, idee, ' ', el('a', { href: lien }, 'Lire le passage'))])),
        trop.length ? el('p', {}, `${enumerer(trop)} : nos cours sur ${enumerer(notions.map(n => minuscule(NOTIONS[n])))} ne s’en servent pas pour ce problème. Si tu y tiens, il faut pouvoir dire en une phrase ce que cela apporte.`) : null);
    }));
  }];
}
function batir(c) {
  const [sujet, probleme, plan, raison] = melanger(c.plans)[0], lieu = el('div'); let ordre;
  do ordre = melanger([0, 1, 2]); while (ordre.every((x, i) => x === i));
  return [[el('p', { class: 'question' }, sujet), el('p', {}, el('strong', {}, 'Problème : '), minuscule(probleme)), lieu], suite => {
    let essais = 0;
    const aide = el('p', { class: 'aide', role: 'status' }, 'Mets les trois parties dans un ordre qui fait avancer la réflexion.');
    const ol = el('ol', { class: 'puzzle' });
    const dessiner = garde => {
      ol.replaceChildren(...ordre.map((k, i) => el('li', {}, el('span', { class: 'piece' }, plan[k][0]), el('span', { class: 'fleches' },
        [[-1, '↑', 'Monter'], [1, '↓', 'Descendre']].map(([pas, signe, mot]) => bouton(signe, () => { const j = i + pas; if (!ordre[j] && ordre[j] !== 0) return; [ordre[i], ordre[j]] = [ordre[j], ordre[i]]; dessiner([j, pas]); }, 'fleche', { 'aria-label': `${mot} : ${plan[k][0]}` }))))));
      if (garde) ol.children[garde[0]].querySelectorAll('button')[garde[1] < 0 ? 0 : 1].focus();
    };
    dessiner();
    const verifier = bouton('Vérifier', () => {
      essais++;
      if (ordre.some((x, i) => x !== i)) {
        aide.textContent = ordre[0] !== 0 ? 'Cherche d’abord la thèse la plus proche de l’opinion commune : c’est elle que les autres viendront corriger.' : 'Le début est bon. La dernière partie doit résoudre la tension, pas seulement la montrer.';
        if (essais < 3) return;
        ordre = [0, 1, 2]; dessiner();
      }
      ol.querySelectorAll('.fleches').forEach(x => x.remove()); verifier.parentElement.remove(); aide.remove();
      lieu.append(el('div', { class: 'retour juste' }, el('strong', {}, essais < 3 ? 'Le plan tient. ' : 'Voici l’ordre attendu. '), raison));
      appuyer();
    });
    lieu.append(aide, ol, el('p', { class: 'suite' }, verifier));
    function appuyer() { // deuxième étape : un appui par partie
      const restants = melanger(plan.map((p, i) => ({ i, texte: [el('strong', {}, p[1]), p[2]] }))); let k = 0, fautes = 0;
      const consigne = el('p', { class: 'aide', role: 'status' }), choix = el('div', { class: 'reponses' });
      const demander = () => { consigne.textContent = `Quel appui pour la partie ${['I', 'II', 'III'][k]} : « ${plan[k][0]} » ?`; };
      choix.append(...restants.map(r => bouton(r.texte, e => {
        if (r.i !== k) { fautes++; const b = e.currentTarget; b.classList.add('secoue'); setTimeout(() => b.classList.remove('secoue'), 400); consigne.textContent = `Cet argument sert une autre partie. Pour « ${plan[k][0]} », que faut-il montrer ?`; return; }
        e.currentTarget.remove(); ol.children[k].querySelector('.piece').append(el('small', {}, el('strong', {}, plan[k][1]), ` ${plan[k][2]}`)); k++;
        if (k < 3) { demander(); choix.querySelector('button')?.focus(); return; }
        consigne.remove(); choix.remove();
        const ok = essais === 1 && fautes <= 1; noter(c, 'plan', ok);
        suite(ok, [sujet, plan.map((p, i) => `${['I', 'II', 'III'][i]}. ${p[0]}.`).join(' '), [adresse(c), 'Relire ce croisement']], el('p', {}, ok ? 'Trois parties, trois appuis : il reste à rédiger.' : 'Le plan est complet maintenant. Relis-le de haut en bas : chaque partie doit répondre à la précédente.'));
      }, 'jeton')));
      demander(); lieu.append(consigne, choix); voirAvant(choix);
    }
  }];
}

const EXERCICES = {
  reperer: ['Repérer les notions', 'Un sujet ne nomme pas toujours les notions qu’il met en jeu.', n => melanger(SUJETS.filter(s => !n || s[1].includes(n))).slice(0, 8).map(reperer)],
  relier: ['Trouver le lien', 'Deux notions, une question qui oblige à les penser ensemble.', n => tirer(n, 'lien', 8).map(relier)],
  problematiser: ['Poser le problème', 'Une problématique garde les deux notions et montre une tension.', n => tirer(n, 'probleme', 6).map(problematiser)],
  appeler: ['Choisir ses auteurs', 'Appeler un auteur, c’est savoir ce qu’il permet de montrer.', n => tirer(n, 'auteurs', 5).map(appeler)],
  batir: ['Bâtir le plan', 'Ordonner trois parties, puis donner un appui à chacune.', n => tirer(n, 'plan', 3).map(batir)],
};
// D'abord ce qui est à revoir, puis ce qui n'a jamais été fait, puis le reste.
function tirer(n, etape, combien) {
  const rang = c => ({ revoir: 0, su: 2 })[etat(c, etape)] ?? 1;
  return melanger(TOUS.filter(c => !n || c.a === n || c.b === n)).sort((x, y) => rang(x) - rang(y)).slice(0, combien);
}

/* ---------- Accueil des exercices ---------- */
const ETAPES = ['lien', 'probleme', 'auteurs', 'plan'], NOM_ETAPE = { relier: 'lien', problematiser: 'probleme', appeler: 'auteurs', batir: 'plan' };
let notion = '';
function accueil() {
  const choix = el('select', { onchange: e => { notion = e.target.value; accueil(); zone.querySelector('select').focus(); } }, el('option', { value: '' }, 'Toutes les notions'), Object.entries(NOTIONS).map(([id, nom]) => el('option', { value: id, selected: id === notion }, nom)));
  const concernes = TOUS.filter(c => !notion || c.a === notion || c.b === notion);
  const reussis = e => concernes.filter(c => etat(c, NOM_ETAPE[e]) === 'su').length;
  page('S’exercer à croiser', 'Du sujet au plan : cinq exercices courts, avec une correction expliquée.',
    el('label', { class: 'sujet' }, 'M’exercer sur ', choix),
    el('section', { class: 'groupe-jeux g-ocre' }, el('ul', {}, Object.entries(EXERCICES).filter(([id]) => id !== 'reperer' || SUJETS.some(s => !notion || s[1].includes(notion))).map(([id, [nom, texte]]) => el('li', {}, el('a', { href: `#${id}` }, el('strong', {}, nom), el('span', {}, texte), reussis(id) && NOM_ETAPE[id] ? el('em', {}, `${reussis(id)} croisements réussis sur ${concernes.length}`) : null))))),
    el('section', { class: 'groupe-jeux g-ciel' }, el('h2', {}, 'Travailler un croisement en entier'), el('p', { class: 'aide' }, 'Le lien, le problème, les auteurs, puis le plan.'),
      el('ul', {}, concernes.map(c => { const n = ETAPES.filter(e => etat(c, e) === 'su').length; return el('li', {}, el('a', { href: `#${c.id}` }, el('strong', {}, paire(c)), n ? el('em', {}, n === 4 ? 'Tout est réussi' : `${n} étape${n > 1 ? 's' : ''} sur 4`) : null)); }))));
}
let deja = false;
function ouvrir() {
  const h = location.hash.slice(1), c = TOUS.find(x => x.id === h);
  if (c) serie(paire(c), c.question === c.sujet ? '' : 'Quatre étapes, du lien au plan.', [relier(c), problematiser(c), appeler(c), batir(c)], ouvrir);
  else if (EXERCICES[h]) { const [nom, texte, faire] = EXERCICES[h]; serie(nom, notion ? `${texte} Ici, avec ${minuscule(NOTIONS[notion])}.` : texte, faire(notion), ouvrir); }
  else accueil();
  if (deja) { scrollTo(0, 0); zone.querySelector('h1').focus({ preventScroll: true }); }
  deja = true;
}
addEventListener('hashchange', ouvrir);
ouvrir();
})();
