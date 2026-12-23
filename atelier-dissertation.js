// L'atelier de dissertation : un sujet, neuf étapes, un brouillon qui se garde tout seul.
// Les sujets, les auteurs et les définitions viennent de donnees/index.js (fabriqué par construire/index.py).
(() => {
const { el, NOTIONS } = window.Site, INDEX = window.INDEX;
const { bouton, minuscule, voirAvant, garder, relire, compter, ecrire, copier, etapes } = window.Exercices;
const zone = document.getElementById('jeu'), IDS = Object.keys(NOTIONS), ROMAINS = ['I', 'II', 'III'], LETTRES = ['a', 'b', 'c'];
const rang = Object.fromEntries(INDEX.notions.map(([id], i) => [id, i]));

/* ---------- Les sujets et les brouillons ---------- */
// Un sujet du site : « liberte-etat/2 » est le deuxième plan du croisement entre la liberté et l'État.
const SUJETS = INDEX.croisements.flatMap(([id, , , sujets]) => sujets.map(([sujet, , annee], i) => ({ id: `${id}/${i + 1}`, sujet, annee, notions: notionsDe(id), plan: `croisements/${id}.html#sujet-${i + 1}` })));
function notionsDe(id) { const a = IDS.find(n => id.startsWith(`${n}-`)); return [a, id.slice(a.length + 1)]; }
const cleDe = s => `jeux:${s.notions[0]}/disserte-${s.id.replace('/', '-')}`;
function brouillons() {
  let cles = []; try { cles = Object.keys(localStorage); } catch { /* navigation privée */ }
  return cles.filter(c => /^jeux:[a-z]+\/disserte-/.test(c)).map(c => {
    const d = relire(c), [, notion, id] = c.match(/^jeux:([a-z]+)\/disserte-(.+)$/), site = SUJETS.find(s => cleDe(s) === c);
    return d && NOTIONS[notion] && (site || (d.sujet && { id: `mien/${notion}/${id}`, sujet: d.sujet, notions: [notion, ...(NOTIONS[d.notion2] ? [d.notion2] : [])], cle: c }));
  }).filter(Boolean);
}
const origine = a => el('span', { class: `origine${a == null ? '' : ' tombe'}` }, a == null ? 'Sujet d’entraînement' : a ? `Bac ${a}` : 'Annales du bac');

let S, D; // le sujet ouvert et son brouillon : { champ: 'texte' }
const v = champ => (D[champ] || '').trim();
function poser(champ, texte) {
  if (texte) D[champ] = texte; else delete D[champ];
  const plein = Object.keys(D).some(k => !['sujet', 'notion2', 'parties'].includes(k));
  garder(S.cle, plein || S.mien ? D : null); marquer();
}
const champ = (nom, titre, plus) => ecrire(titre, D[nom], t => poser(nom, t), plus);

/* ---------- Ce que la page peut vérifier ---------- */
const mots = t => new Set((t.toLowerCase().match(/[\p{L}]{4,}/gu) || []));
function ressemble(a, b) { const A = mots(a), B = mots(b); return A.size && B.size && [...A].filter(m => B.has(m)).length / Math.max(A.size, B.size) > .8; }
const parties = () => ROMAINS.slice(0, +(D.parties || 3)).map((r, i) => ({
  r, i, these: v(`p${i}`), transition: v(`p${i}t`), args: LETTRES.map(l => ({ l, idee: v(`p${i}${l}`), auteur: v(`p${i}${l}-auteur`), exemple: v(`p${i}${l}-exemple`) })).filter(a => a.idee || a.auteur || a.exemple),
}));
const nomAuteur = id => (INDEX.auteurs.find(a => a[0] === id) || [])[1] || id;
const REMARQUES = {
  0: () => [v('mots') && !/[=:]|c’est|c'est|signifie|veut dire|désigne|au sens/i.test(v('mots')) && 'Tu as relevé des mots : dis aussi ce que chacun veut dire ici.'],
  2: () => [v('oui') && v('non') && ressemble(v('oui'), v('non')) && 'Tes deux réponses se ressemblent beaucoup. Il en faut deux qui ne peuvent pas être vraies ensemble, au moins en apparence.',
    (v('oui') && !/parce qu|car |puisqu|en effet/i.test(v('oui')) || v('non') && !/parce qu|car |puisqu|en effet/i.test(v('non'))) && 'Donne une raison à chaque réponse (« parce que… »). Sans raison, il n’y a pas de problème, seulement deux avis.'],
  3: () => { const p = v('probleme'); return !p ? [] : [!p.includes('?') && 'Une problématique se pose sous forme de question.', ressemble(p, S.sujet) && 'Ta problématique reprend presque les mots du sujet. Elle doit dire ce qui fait difficulté.', compter(p) > 60 && `Elle compte ${compter(p)} mots : cherche une seule phrase, que l’on comprenne à la première lecture.`, /^(est-ce que )?.{0,60}\?$/i.test(p) && !ressemble(p, S.sujet) && compter(p) < 9 && 'Elle est très courte : montre-t-elle les deux idées qui s’opposent ?']; },
  4: () => {
    const P = parties(), vides = P.filter(p => !p.these).map(p => p.r), noms = P.flatMap(p => [...new Set(p.args.map(a => a.auteur).filter(Boolean))]);
    if (vides.length === P.length) return [];
    return [vides.length && `Il manque l’idée de la partie ${vides.join(' et de la partie ')}.`,
      ...P.filter(p => p.these.includes('?')).map(p => `Partie ${p.r} : c’est une question. Écris la réponse que cette partie défend.`),
      ...P.filter(p => p.these && compter(p.these) < 4).map(p => `Partie ${p.r} : un thème ne suffit pas. Fais une phrase, qui réponde au sujet.`),
      ...P.filter(p => /^(selon|pour|d’après|d'après) /i.test(p.these)).map(p => `Partie ${p.r} : commence par l’idée, pas par l’auteur.`),
      ...P.slice(1).filter((p, k) => p.these && P[k].these && ressemble(p.these, P[k].these)).map(p => `La partie ${p.r} ressemble beaucoup à la précédente. Qu’apporte-t-elle ?`),
      ...P.filter(p => p.these && p.args.filter(a => a.idee).length < 2).map(p => `Partie ${p.r} : prévois au moins deux arguments.`),
      ...P.slice(0, -1).filter(p => p.these && !p.transition).map(p => `Après la partie ${p.r}, écris la transition : pourquoi ne peut-on pas s’arrêter là ?`),
      P.some(p => p.args.length) && !P.some(p => p.args.some(a => a.exemple)) && 'Aucun exemple pour l’instant. Il en faut, et il faudra les analyser.',
      noms.length > 1 && new Set(noms).size === 1 && `Un seul auteur, ${nomAuteur(noms[0])}, dans tout le plan : cherche qui pourrait lui répondre.`];
  },
  5: () => { const t = v('intro'); return !t ? [] : [/^(de tout temps|depuis (toujours|la nuit des temps|l’antiquité)|depuis que l’homme|l’homme s’est toujours)/i.test(t.replace(/'/g, '’')) && 'Évite « de tout temps » : pars d’une situation précise.', !t.includes('?') && 'Je n’y trouve pas de question : la problématique doit apparaître.', compter(t) < 60 && 'Elle est courte. Les définitions, la tension, la question et le plan y sont-ils tous ?']; },
  6: () => { const t = v('paragraphe'); return !t ? [] : [compter(t) < 80 && 'Un paragraphe développé compte souvent plus de 120 mots. As-tu expliqué l’argument, puis analysé l’exemple ?', /comme (le dit|disait|l’a dit) .{0,40}«/i.test(t.replace(/'/g, '’')) && !/c’est-à-dire|autrement dit|en effet|cela veut dire|signifie/i.test(t.replace(/'/g, '’')) && 'Tu cites un auteur : explique la citation avec tes mots.']; },
  7: () => { const t = v('conclusion'); return !t ? [] : [ressemble(t, v('intro')) && 'Elle ressemble à ton introduction. La réponse doit avoir avancé.', t.endsWith('?') && 'Elle finit par une question. Rien ne t’y oblige : ce qui compte, c’est de répondre au sujet.', compter(t) < 35 && 'Elle est très courte. Rappelle le chemin parcouru, puis réponds.']; },
};
const remarques = i => (REMARQUES[i]?.() || []).filter(Boolean);

/* ---------- Les aides ---------- */
const aideMots = () => el('details', { class: 'aide-atelier' }, el('summary', {}, 'Les définitions du site'), S.notions.map(n => {
  const i = rang[n], distinctions = INDEX.concepts.filter(c => c[2] === i && c[3].startsWith('fiche.html'));
  return [el('h3', {}, NOTIONS[n]), el('p', {}, INDEX.notions[i][2]), el('dl', { class: 'raisons' }, distinctions.map(([mot, sens]) => [el('dt', {}, mot), el('dd', {}, sens)])), el('p', {}, el('a', { href: `${n}/fiche.html` }, 'Ouvrir la fiche'))];
}));
const exemple = (...contenu) => S.sujet.startsWith('Serions-nous plus libres sans l’État') ? null : el('details', { class: 'aide-atelier' }, el('summary', {}, 'Un exemple, sur un autre sujet'), el('p', { class: 'aide' }, 'Serions-nous plus libres sans l’État ?'), contenu.map(c => el('p', {}, c)));
function choixAuteur(cle) {
  const these = el('p', { class: 'aide these-auteur' });
  const liste = S.notions.map(n => [n, INDEX.auteurs.filter(a => a[3].some(x => x[0] === rang[n]))]);
  const montrer = () => {
    const a = INDEX.auteurs.find(x => x[0] === D[cle]); these.replaceChildren(); if (!a) return;
    const [n, x] = S.notions.map(m => [m, a[3].find(y => y[0] === rang[m])]).find(y => y[1]) || [];
    if (x) these.append(x[2], ' ', el('a', { href: `${n}/auteurs.html#${x[1]}` }, 'Sa fiche'));
  };
  const vus = new Set();
  const choix = el('select', { onchange: e => { poser(cle, e.target.value); montrer(); } }, el('option', { value: '' }, 'Aucun auteur'),
    liste.map(([n, l]) => el('optgroup', { label: NOTIONS[n] }, l.filter(a => !vus.has(a[0]) && vus.add(a[0])).map(a => el('option', { value: a[0], selected: D[cle] === a[0] }, a[1])))));
  montrer();
  return el('div', { class: 'champ' }, el('label', {}, el('span', { class: 'aide' }, 'Un auteur pour l’appuyer '), choix), these);
}
const verifier = (i, mot = 'Relire cette étape') => {
  const lieu = el('div', { role: 'status' });
  return [el('p', { class: 'suite' }, bouton(mot, () => { const r = REMPLIE[i].some(c => v(c)) || i === 4 && parties().some(p => p.args.length) ? remarques(i) : ['Rien n’est encore écrit ici.']; lieu.replaceChildren(el('div', { class: 'remarques' }, r.length ? [el('strong', {}, r.length > 1 ? `${r.length} remarques` : 'Une remarque'), el('ul', {}, r.map(x => el('li', {}, x)))] : [el('strong', {}, 'Rien à signaler sur la forme.'), el('p', {}, 'La page ne juge pas tes idées. Relis-toi, ou montre-le à quelqu’un.')])); voirAvant(lieu); }, 'bouton secondaire')), lieu];
};
/* Remplir une zone à partir de ce qui est déjà écrit, sans jamais effacer. */
const reprendre = (nom, mot, texte, i) => v(nom) ? null : el('p', { class: 'suite' }, bouton(mot, () => { poser(nom, texte()); aller(i); }, 'bouton secondaire'));

/* ---------- Les neuf étapes ---------- */
const ETAPES = [
  ['Les mots', () => [el('p', {}, 'Recopie le sujet, puis arrête-toi sur chaque mot important. Que veut-il dire ici ? A-t-il un autre sens ? Les petits mots comptent aussi : « peut-on », « doit-on », « toujours », « suffit-il ».'),
    champ('mots', 'Mes définitions', { rows: 7, repere: 'Un mot par ligne : ce qu’il veut dire dans ce sujet' }), aideMots(),
    exemple('Libre : que rien ne m’empêche d’agir ; ou bien que personne ne puisse me commander selon son caprice.', 'L’État : le pouvoir qui fait les lois et les fait respecter sur un territoire. Ce n’est ni la société ni le gouvernement du moment.', '« Plus » : le sujet demande une comparaison, pas un tout ou rien.'), verifier(0)]],
  ['Les présupposés', () => [el('p', {}, 'Une question tient toujours certaines choses pour acquises. Les trouver, c’est voir ce que l’on pourrait refuser.'),
    champ('presupposes', 'Ce que le sujet suppose sans le dire', { rows: 4, repere: 'Le sujet suppose que…' }),
    exemple('Le sujet suppose que l’État limite notre liberté, au moins un peu. Il suppose aussi que l’on pourrait vivre sans lui, et que l’on saurait alors à quoi ressemblerait cette vie.')]],
  ['La contradiction', () => [el('p', {}, 'Réponds spontanément, avec une raison. Puis donne la meilleure raison de répondre le contraire. Le problème est là où les deux raisons tiennent.'),
    champ('oui', 'À première vue…', { rows: 3, repere: 'Oui, parce que…' }), champ('non', 'Et pourtant…', { rows: 3, repere: 'Non, car…' }),
    exemple('À première vue, oui, car l’État interdit, surveille et punit : sans lui, plus personne ne me commanderait.', 'Et pourtant non, car sans loi commune, je dépendrais du plus fort, et je passerais mon temps à le craindre.'), verifier(2)]],
  ['La problématique', () => [el('p', {}, 'Réunis tes deux raisons dans une seule question. On doit y sentir pourquoi il est difficile de répondre.'), rappel(['À première vue', 'oui'], ['Et pourtant', 'non']),
    champ('probleme', 'Ma problématique', { rows: 3, repere: 'Comment… alors que… ?' }),
    exemple('Sans État, plus personne ne me commande : mais qui me protégerait de ceux qui voudraient le faire à sa place ?'), verifier(3)]],
  ['Le plan', plan],
  ['L’introduction', () => [el('p', {}, 'Une situation concrète, les mots du sujet, ce qui s’oppose, la question, puis le chemin que tu vas suivre. En copie, tout cela s’écrit à la suite, sans titres.'),
    rappel(['Mots', 'mots'], ['À première vue', 'oui'], ['Et pourtant', 'non'], ['Problématique', 'probleme']),
    reprendre('intro', 'Partir de ce que j’ai déjà écrit', () => [v('oui'), v('non'), v('probleme'), parties().filter(p => p.these).map((p, i) => `${['Nous verrons d’abord que', 'Nous montrerons ensuite que', 'Nous nous demanderons enfin si'][i]} ${minuscule(p.these)}`).join(' ')].filter(Boolean).join('\n'), 5),
    champ('intro', 'Mon introduction', { rows: 11, repere: 'Écris ici. Ton texte est enregistré au fur et à mesure.' }), verifier(5)]],
  ['Un paragraphe', () => [el('p', {}, 'Rédige un seul argument, jusqu’au bout : l’idée, pourquoi elle est vraie, l’auteur qui permet de la penser, un exemple analysé, puis ce que cela répond au sujet.'),
    argumentsDuPlan(), champ('paragraphe', 'Mon paragraphe', { rows: 11, repere: 'L’idée d’abord, sans nom d’auteur' }), verifier(6)]],
  ['La conclusion', () => [el('p', {}, 'Rappelle le chemin en deux phrases, puis réponds à la question. Pas d’idée nouvelle, pas d’auteur nouveau.'), rappel(['Problématique', 'probleme']),
    champ('conclusion', 'Ma conclusion', { rows: 7 }), verifier(7)]],
  ['Ma copie', copie],
];
const REMPLIE = [['mots'], ['presupposes'], ['oui', 'non'], ['probleme'], ['p0', 'p1'], ['intro'], ['paragraphe'], ['conclusion']];

const rappel = (...l) => { const pleins = l.filter(([, c]) => v(c)); return pleins.length ? el('dl', { class: 'rappel' }, pleins.map(([nom, c]) => [el('dt', {}, nom), el('dd', {}, v(c))])) : null; };
function argumentsDuPlan() {
  const l = parties().flatMap(p => p.args.filter(a => a.idee).map(a => ({ p, a })));
  return l.length ? el('details', { class: 'aide-atelier' }, el('summary', {}, 'Les arguments de mon plan'), el('ul', { class: 'consignes' }, l.map(({ p, a }) => el('li', {}, `${p.r}, ${a.l}. ${a.idee}`, a.auteur ? ` (${nomAuteur(a.auteur)})` : '')))) : null;
}
function plan() {
  const n = +(D.parties || 3), lieu = el('div', { class: 'parties-atelier' });
  lieu.append(...ROMAINS.slice(0, n).map((r, i) => el('section', { class: 'partie-atelier' }, el('h3', {}, `Partie ${r}`),
    champ(`p${i}`, 'L’idée défendue', { rows: 2, aide: ['La réponse la plus naturelle, avec ses meilleures raisons.', 'Ce que la première réponse ne voyait pas.', 'Une réponse qui tient compte des deux, souvent en précisant le sens d’un mot.'][i] }),
    LETTRES.map(l => el('details', { class: 'argument', open: l !== 'c' || !!v(`p${i}c`) }, el('summary', {}, `Argument ${l}`),
      champ(`p${i}${l}`, 'L’argument', { rows: 2, repere: 'En effet…' }), choixAuteur(`p${i}${l}-auteur`), champ(`p${i}${l}-exemple`, 'Un exemple', { rows: 2, repere: 'Un cas précis, que tu pourras analyser' }))),
    i < n - 1 ? champ(`p${i}t`, 'La transition', { rows: 2, repere: 'Mais peut-on s’en tenir là ? …' }) : null)));
  return [el('p', {}, 'Chaque partie défend une réponse au sujet, et la suivante naît de ce qui manquait à la précédente. Trois parties sont courantes, mais aucun nombre n’est imposé.'), rappel(['Problématique', 'probleme']),
    el('div', { class: 'choix-jeu', role: 'group', 'aria-label': 'Nombre de parties' }, [2, 3].map(k => bouton(`${k === 2 ? 'Deux' : 'Trois'} parties`, () => { poser('parties', String(k)); aller(4); }, 'puce', { 'aria-pressed': String(k === n) }))),
    lieu, exemple('I. Sans État, aucun pouvoir ne pèserait sur nous. II. Mais la fin de l’État serait le retour de la loi du plus fort. III. Nous ne serions pas plus libres sans État, mais avec un État limité.', 'Transition de I à II : l’absence de maître officiel n’est pas encore l’absence de maître.'), verifier(4)];
}

function texteEntier() {
  const l = [S.sujet, ''], bloc = (titre, t) => t && l.push(titre.toUpperCase(), t, '');
  bloc('Les mots', v('mots')); bloc('Les présupposés', v('presupposes')); bloc('À première vue', v('oui')); bloc('Et pourtant', v('non')); bloc('Problématique', v('probleme'));
  const P = parties().filter(p => p.these || p.args.length);
  if (P.length) l.push('PLAN', ...P.flatMap(p => [`${p.r}. ${p.these}`, ...p.args.map(a => `   ${a.l}) ${[a.idee, a.auteur && `Auteur : ${nomAuteur(a.auteur)}`, a.exemple && `Exemple : ${a.exemple}`].filter(Boolean).join(' — ')}`), ...(p.transition ? [`   Transition : ${p.transition}`] : [])]), '');
  bloc('Introduction', v('intro')); bloc('Un paragraphe', v('paragraphe')); bloc('Conclusion', v('conclusion'));
  return l.join('\n').trim();
}
function copie() {
  const bloc = (titre, t) => t ? el('section', {}, el('h3', {}, titre), t.split(/\n+/).map(x => el('p', {}, x))) : null;
  const P = parties().filter(p => p.these || p.args.length), manque = ETAPES.slice(0, 8).filter((_, i) => !faite(i)).map(([nom]) => nom);
  const toutes = ETAPES.slice(0, 8).flatMap(([nom], i) => remarques(i).map(r => [nom, r]));
  if (manque.length === 8) return [el('p', {}, 'Ta copie est vide pour l’instant. Commence par les mots du sujet.'), el('p', { class: 'suite' }, bouton('Aller à la première étape', () => aller(0)))];
  return [manque.length ? el('p', { class: 'aide' }, `Encore à écrire : ${manque.map(m => m === 'Les mots' ? 'les mots du sujet' : minuscule(m)).join(', ')}.`) : null,
    el('div', { class: 'mon-travail' }, el('p', { class: 'question' }, S.sujet), bloc('Les mots du sujet', v('mots')), bloc('Les présupposés', v('presupposes')), rappel(['À première vue', 'oui'], ['Et pourtant', 'non'], ['Problématique', 'probleme']),
      P.length ? el('section', {}, el('h3', {}, 'Le plan'), el('ol', { class: 'mouvements-texte' }, P.map(p => el('li', {}, el('strong', {}, p.these || '(idée à trouver)'), p.args.map(a => el('p', {}, `${a.l}) ${a.idee}`, a.auteur ? ` Auteur : ${nomAuteur(a.auteur)}.` : '', a.exemple ? ` Exemple : ${a.exemple}` : '')), p.transition ? el('p', { class: 'aide' }, `Transition. ${p.transition}`) : null)))) : null,
      bloc('L’introduction', v('intro')), bloc('Un paragraphe rédigé', v('paragraphe')), bloc('La conclusion', v('conclusion'))),
    el('p', { class: 'suite' }, copier('Copier tout', texteEntier), bouton('Imprimer', () => print(), 'bouton secondaire')),
    toutes.length ? el('div', { class: 'remarques' }, el('strong', {}, 'Ce que la page a repéré'), el('ul', {}, toutes.map(([nom, r]) => el('li', {}, el('em', {}, nom), ` ${r}`)))) : null,
    el('section', {}, el('h3', {}, 'À toi de juger'), el('p', {}, 'La page ne sait pas lire tes idées. Pose-toi les questions du correcteur.'),
      el('ul', { class: 'consignes' }, ['Chaque partie répond-elle au sujet, et pas à un sujet voisin ?', 'Un lecteur qui ne connaît pas les auteurs comprendrait-il l’argument ?', 'Mes exemples prouvent-ils quelque chose, ou décorent-ils ?', 'La deuxième partie discute-t-elle vraiment la première ?', 'Ma conclusion dit-elle plus que ma première réponse ?'].map(q => el('li', {}, q)))),
    S.plan ? el('section', {}, el('h3', {}, 'Comparer avec un plan du site'), faite(4) ? el('p', {}, 'Un autre plan que le tien peut être juste. Regarde surtout comment les parties s’enchaînent. ', el('a', { href: S.plan }, 'Voir le plan détaillé de ce sujet')) : el('p', {}, 'Le plan détaillé de ce sujet s’affichera ici quand tu auras écrit au moins deux parties du tien.')) : null,
    el('p', { class: 'suite' }, bouton('Effacer ce brouillon', e => {
      const b = e.currentTarget; if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Effacer pour de bon ?'; setTimeout(() => { delete b.dataset.sur; b.textContent = 'Effacer ce brouillon'; }, 4000); return; }
      garder(S.cle, null); location.hash = '';
    }, 'bouton secondaire'))];
}

/* ---------- Un sujet, étape par étape ---------- */
let ici = 0, nav;
const faite = i => i < 8 && REMPLIE[i].every(c => v(c));
function marquer() { const n = etapes(ETAPES.map(([nom], i) => [nom, faite(i)]), ici, aller); nav?.replaceWith(n); nav = n; }
function aller(i) {
  ici = i; marquer();
  const panneau = el('section', { class: 'panneau', 'aria-labelledby': 'etape' }, el('h2', { id: 'etape', tabindex: '-1' }, ETAPES[i][0]), ETAPES[i][1](), i < 8 ? el('p', { class: 'suite' }, bouton('Étape suivante', () => aller(i + 1))) : null);
  zone.querySelector('.panneau').replaceWith(panneau);
  const h = panneau.querySelector('h2'); h.focus({ preventScroll: true });
  const { top } = h.getBoundingClientRect(); if (top < 60 || top > innerHeight * .7) h.scrollIntoView({ block: 'start' });
}
function ouvrirSujet(s) {
  S = { ...s, cle: s.cle || cleDe(s), mien: !s.plan }; D = { ...relire(S.cle), sujet: s.sujet }; nav = el('div');
  zone.replaceChildren(el('header', {}, el('p', { class: 'fil-croisement' }, el('a', { href: '#' }, 'Choisir un autre sujet')), el('h1', { tabindex: '-1', class: 'titre-sujet' }, s.sujet), el('p', { class: 'note' }, s.notions.map(n => NOTIONS[n]).join(' · '), s.plan ? [' ', origine(s.annee)] : null)), nav, el('section', { class: 'panneau' }));
  document.title = `${s.sujet} – Bac Philo`;
  const prochaine = ETAPES.findIndex((_, i) => !faite(i)); aller(prochaine);
}

/* ---------- Choisir ---------- */
let filtre = '', toutVoir = false;
function accueil() {
  const miens = brouillons(), n = filtre, liste = SUJETS.filter(s => !n || s.notions.includes(n)), montres = toutVoir ? liste : liste.slice(0, 12);
  const options = premier => [el('option', { value: '' }, premier), IDS.map(id => el('option', { value: id, selected: id === n }, NOTIONS[id]))];
  const avancee = s => { D = relire(s.cle || cleDe(s)) || {}; return REMPLIE.filter((_, i) => faite(i)).length; };
  const formulaire = el('form', { class: 'sujet-libre', onsubmit: e => {
    e.preventDefault(); const f = e.target, sujet = f.sujet.value.trim(), notion = f.notion.value; if (!sujet || !notion) return;
    const id = Date.now().toString(36), cle = `jeux:${notion}/disserte-${id}`; garder(cle, { sujet, ...(f.notion2.value && f.notion2.value !== notion ? { notion2: f.notion2.value } : {}) });
    libre = { id: `mien/${notion}/${id}`, sujet, cle, notions: [notion, ...(f.notion2.value && f.notion2.value !== notion ? [f.notion2.value] : [])] }; location.hash = libre.id;
  } }, el('label', { class: 'champ' }, el('strong', {}, 'Le sujet'), el('input', { name: 'sujet', type: 'text', required: true, maxlength: 200, placeholder: 'Le sujet que ton professeur a donné' })),
    el('label', { class: 'champ' }, el('strong', {}, 'La notion principale'), el('select', { name: 'notion', required: true }, options('Choisir'))), el('label', { class: 'champ' }, el('strong', {}, 'Une deuxième notion'), el('select', { name: 'notion2' }, el('option', { value: '' }, 'Aucune'), IDS.map(id => el('option', { value: id }, NOTIONS[id])))), el('button', { class: 'bouton' }, 'Commencer'));
  zone.replaceChildren(el('header', {}, el('h1', { tabindex: '-1' }, 'L’atelier de dissertation'), el('p', { class: 'note' }, 'Du sujet à la conclusion, en neuf étapes. Tu écris, la page te guide et garde ton brouillon.')),
    ...(miens.length ? [el('section', { class: 'mes-brouillons' }, el('h2', {}, 'Mes brouillons'), el('ul', { class: 'liste-sujets' }, miens.map(s => el('li', {}, el('a', { href: `#${s.id}` }, s.sujet), ' ', el('small', {}, `${avancee(s)} étape${avancee(s) > 1 ? 's' : ''} sur 8`)))))] : []),
    el('section', {}, el('h2', {}, 'Choisir un sujet'), el('label', { class: 'sujet' }, 'Notion ', el('select', { id: 'filtre-notion', onchange: e => { filtre = e.target.value; toutVoir = false; accueil(); document.getElementById('filtre-notion').focus(); } }, options('Toutes les notions'))),
      el('p', { class: 'aide' }, `${liste.length} sujets avec, à la fin, un plan détaillé auquel comparer le tien.`),
      el('ul', { class: 'liste-sujets' }, montres.map(s => el('li', {}, el('a', { href: `#${s.id}` }, s.sujet), ' ', origine(s.annee)))),
      liste.length > montres.length ? el('p', { class: 'suite' }, bouton(`Voir les ${liste.length - montres.length} autres sujets`, () => { toutVoir = true; accueil(); zone.querySelectorAll('.liste-sujets:last-of-type a')[miens.length + 12]?.focus(); }, 'bouton secondaire')) : null),
    el('section', {}, el('h2', {}, 'Travailler mon propre sujet'), formulaire),
    el('p', { class: 'aide' }, 'Première fois ? Lis d’abord ', el('a', { href: 'dissertation.html' }, 'la méthode de la dissertation'), '.'));
  document.title = 'L’atelier de dissertation – Bac Philo';
}

let deja = false, libre;
function ouvrir() {
  const h = decodeURIComponent(location.hash.slice(1)), s = SUJETS.find(x => x.id === h) || (libre?.id === h && libre) || (h.startsWith('mien/') && brouillons().find(b => b.id === h));
  if (s) ouvrirSujet(s); else { if (NOTIONS[h]) filtre = h; accueil(); }
  if (deja || s) scrollTo(0, 0);
  if (deja) zone.querySelector('h1').focus({ preventScroll: true });
  deja = true;
}
addEventListener('hashchange', ouvrir);
// Le brouillon a changé ailleurs (autre onglet, autre appareil) : on le reprend, sauf pendant que l'élève écrit.
addEventListener('storage', e => { if (S && e.key === S.cle && zone.querySelector('.panneau') && !zone.contains(document.activeElement?.closest('textarea'))) { D = { ...relire(S.cle), sujet: S.sujet }; aller(ici); } });
ouvrir();
})();
