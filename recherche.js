// Recherche dans tout le site. Les données viennent de donnees/index.js et donnees/textes.js (fabriqués par construire/index.py).
// Le même moteur sert à la page recherche.html et aux suggestions de l'accueil.
(() => {
const RACINE = document.currentScript.src.replace(/recherche\.js.*$/, '');

/* ---------- Charger les données ----------
   Par une balise <script>, pour que le site marche aussi ouvert depuis un dossier. */
const enCours = {};
const charger = (fichier, nom) => enCours[nom] ??= new Promise((ok, non) => {
  const s = document.createElement('script');
  s.src = `${RACINE}donnees/${fichier}`;
  s.onload = () => ok(window[nom]);
  s.onerror = () => { s.remove(); delete enCours[nom]; non(new Error(`${fichier} n’a pas pu être chargé`)); };
  document.head.append(s);
});

/* ---------- Comparer des mots ---------- */
const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set('le la les l un une des de du d et ou a au aux en dans par pour sur avec sans que qui quoi qu ce cet cette ces c est es sont s se sa son ses n ne pas t te tu ton ta j je il ils elle elles on nous vous m me mon ma mes y peut peuvent faut doit t il quel quelle quels quelles comment pourquoi si plus'.split(' '));
const racine = m => m.length > 3 ? m.replace(/[sx]$/, '') : m;

// Nombre de lettres à changer pour passer d'un mot à l'autre (deux lettres échangées comptent pour une).
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let avant2, avant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const ligne = [i];
    for (let j = 1; j <= b.length; j++) {
      ligne[j] = Math.min(avant[j] + 1, ligne[j - 1] + 1, avant[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) ligne[j] = Math.min(ligne[j], avant2[j - 2] + 1);
    }
    if (Math.min(...ligne) > max) return max + 1;
    avant2 = avant; avant = ligne;
  }
  return avant[b.length];
}

/* ---------- Ce que l'on peut trouver ---------- */
const GROUPES = {
  notion: ['Notions', 1.5], auteur: ['Philosophes', 1.4], concept: ['Définitions', 1.1], oeuvre: ['Œuvres', 1.15], citation: ['Citations', 1],
  etude: ['Étudier une œuvre', 1.35], methode: ['Réussir l’épreuve', 1.3], croisement: ['Croisements', 1.2], chapitre: ['Chapitres des cours', 1], plan: ['Plans et sujets de dissertation', 1.05], outil: ['Fiches, cartes et exercices', .8], video: ['Vidéos', .7], passage: ['Dans le texte des cours', .6],
};
const OUTILS = [
  ['cours-allege.html', 'Cours allégé', 'Les mêmes chapitres, en plus court', 'résumé court'],
  ['fiche.html', 'Fiche de révision', 'L’essentiel en une ou deux pages', 'résumé synthèse'],
  ['carte.html', 'Carte mentale', 'Toute la notion en une page', 'schéma mindmap'],
  ['auteurs.html', 'Dossier des auteurs', 'Thèse, arguments, citations et objections', 'philosophes'],
  ['entrainement.html', 'Tous les exercices', 'S’entraîner sur cette notion', 'jeux entraînement entraîner'],
  ['entrainement.html#flashcards', 'Flashcards', 'Questions, citations, auteurs et distinctions', 'cartes mémoire mémoriser'],
  ['entrainement.html#vrai-faux', 'Vrai, faux ou piège ?', 'Dix affirmations, avec ou sans chrono', 'quiz qcm test'],
  ['entrainement.html#paires', 'Les paires', 'Relier chaque auteur à son idée ou à son œuvre', 'associer jeu'],
  ['entrainement.html#comparer', 'Comparateur d’auteurs', 'Deux ou trois auteurs côte à côte', 'opposition différence tableau'],
  ['entrainement.html#problematiser', 'Trouver le problème', 'Repérer deux idées qui se contredisent', 'problématique problématiser dissertation'],
  ['entrainement.html#plan', 'Construire le plan', 'Placer les arguments dans chaque partie', 'dissertation'],
  ['entrainement.html#ecrire', 'Bac à sable', 'Écrire une introduction ou un paragraphe', 'dissertation rédiger rédaction introduction'],
  ['entrainement.html#repliques', 'Qui répond à qui ?', 'Trouver l’objection qui vise le bon argument', 'duel débat'],
  ['entrainement.html#expliquer', 'Explique-le en 60 secondes', 'À voix haute ou en cinq phrases', 'oral réciter'],
];
const METHODES = [
  ['bac.html', 'L’épreuve du bac', 'Durée, coefficient, sujets, notation, conseils pour choisir son sujet', 'bac épreuve examen barème note coefficient durée date oral rattrapage'],
  ['dissertation.html', 'La méthode de la dissertation', 'De l’analyse du sujet à la conclusion, en huit étapes', 'dissertation méthode analyser problématique problématiser plan introduction transition conclusion paragraphe présupposé rédiger'],
  ['dissertation.html#comparer', 'Copies comparées : dissertation', 'Une introduction, un paragraphe et une conclusion à trois niveaux', 'exemple copie corrigé dissertation niveau'],
  ['dissertation-exemple.html', 'Une dissertation entière, annotée', 'Serions-nous plus libres sans l’État ?', 'exemple copie corrigé dissertation rédigée'],
  ['atelier-dissertation.html', 'L’atelier de dissertation', 'Construire sa copie pas à pas, sur 280 sujets ou sur le sien', 'dissertation entraînement brouillon construire plan problématique'],
  ['explication.html', 'La méthode de l’explication de texte', 'Lire, trouver la thèse, découper, expliquer', 'explication commentaire texte méthode thèse thème mouvements rédiger'],
  ['explication.html#paraphrase', 'Paraphrase ou explication ?', 'Trois phrases, redites puis expliquées', 'paraphrase paraphraser'],
  ['explication-exemple.html', 'Une explication de texte entière, annotée', 'Épicure, « la mort n’est rien pour nous »', 'exemple copie corrigé explication commentaire rédigé'],
  ['atelier-explication.html', 'L’atelier d’explication de texte', 'Dix-huit textes d’auteurs à travailler, avec leur correction', 'explication commentaire texte entraînement'],
  ['reperes.html', 'Les 31 repères du programme', 'Les distinctions à connaître, avec un exemple et un exercice pour chacune', 'repère repères distinction distinctions vocabulaire'],
];
let entrees, vocabulaire, passages, NOMS;

const entree = (type, titre, texte, url, plus = {}) => {
  const e = { type, titre, texte, url, ...plus };
  e.T = ` ${simple(titre)} `; e.K = ` ${simple(plus.mots || '')} `; e.X = ` ${simple(texte + ' ' + (plus.note || ''))} `;
  return e;
};
const origine = annee => annee == null ? '' : ` · ${annee ? `bac ${annee}` : 'annales du bac'}`;
async function preparer() {
  if (entrees) return;
  const I = await charger('index.js', 'INDEX');
  if (entrees) return;
  NOMS = I.notions.map(n => n[1]);
  const u = (i, page) => `${I.notions[i][0]}/${page}`, liens = l => l.map(([i, page]) => [u(i, page), NOMS[i]]);
  entrees = [
    ...I.notions.map(([id, nom, def, themes]) => entree('notion', nom, def, `${id}/cours.html`, { mots: themes, liens: [[`${id}/cours-allege.html`, 'Cours allégé'], [`${id}/fiche.html`, 'Fiche'], [`${id}/carte.html`, 'Carte mentale'], [`${id}/entrainement.html`, 'Exercices']] })),
    ...I.auteurs.map(([id, nom, autres, l]) => entree('auteur', nom, l[0][2], `philosophes/${id}.html`, { mots: autres, large: l.length, liens: l.map(([i, a]) => [u(i, `auteurs.html#${a}`), NOMS[i]]) })),
    ...I.concepts.map(([mot, sens, i, page]) => entree('concept', mot, sens, u(i, page), { note: NOMS[i] })),
    ...I.oeuvres.map(([titre, auteur, l]) => entree('oeuvre', titre, auteur, u(...l[0]), { liens: liens(l) })),
    ...I.citations.map(([texte, source, l]) => entree('citation', `« ${texte} »`, source, u(...l[0]), { note: l.map(x => NOMS[x[0]]).join(', ') })),
    ...I.etudes.flatMap(({ id, nom, texte, chapitres, mots, citations, plans, videos }) => {
      const v = ancre => `${id}/cours.html#${ancre}`, plus = { note: nom };
      return [
        entree('etude', nom, texte, `${id}/cours.html`, { mots: 'œuvre étude livre oral', liens: [[`${id}/carte.html`, 'Carte mentale'], [v('plan-oeuvre'), 'Le plan du livre'], [v('exemples'), 'Les exemples'], [v('tester'), 'Se tester'], [v('videos'), 'Vidéos']] }),
        ...chapitres.map(([n, titre, reponse]) => entree('chapitre', `${n}. ${titre}`, reponse, v(`ch${n}`), plus)),
        ...mots.map(([mot, sens, a]) => entree('concept', mot, sens, v(a), plus)),
        ...citations.map(([mots, source, a]) => entree('citation', `« ${mots} »`, source, v(a), plus)),
        ...plans.map(([sujet, probleme, a]) => entree('plan', sujet, probleme, v(a), { note: `${nom} · plan détaillé` })),
        ...videos.map(([titre, qui, a]) => entree('video', titre, qui, v(a), plus)),
      ];
    }),
    ...METHODES.map(([page, titre, texte, mots]) => entree('methode', titre, texte, page, { mots })),
    ...I.extraits.map(([id, auteur, titre, theme, l]) => entree('methode', `Expliquer un texte : ${auteur}`, titre, `atelier-explication.html#${id}`, { mots: 'explication texte commentaire', note: `${theme} · ${l.map(i => NOMS[i]).join(', ')}` })),
    ...I.reperes.map(([id, titre, sens]) => entree('concept', titre, sens, `reperes.html#${id}`, { mots: 'repère', note: 'Repère du programme' })),
    ...I.croisements.map(([id, titre, question, rediges]) => entree('croisement', titre, question, `croisements/${id}.html`, { mots: rediges[0][0] })),
    ...I.croisements.flatMap(([id, titre, , rediges, bac]) => [
      ...rediges.map(([sujet, probleme, annee], i) => entree('plan', sujet, probleme, `croisements/${id}.html#sujet-${i + 1}`, { note: `${titre} · plan détaillé${origine(annee)}` })),
      ...bac.map(([sujet, annee]) => entree('plan', sujet, '', `croisements/${id}.html#sujets`, { note: `${titre}${origine(annee)}`, poids: .8 })),
    ]),
    ...I.chapitres.map(([titre, texte, i, page, n]) => entree('chapitre', n ? `${n}. ${titre}` : titre, texte, u(i, page), { note: NOMS[i], poids: n ? 1 : .75 })),
    ...I.plans.map(([sujet, probleme, i, page, detail]) => entree('plan', sujet, probleme, u(i, page), { note: `${NOMS[i]} · ${detail ? 'plan détaillé' : 'sujet'}`, poids: detail ? 1 : .8 })),
    ...I.notions.flatMap(([id, nom]) => OUTILS.map(([page, titre, texte, mots]) => entree('outil', titre, texte, `${id}/${page}`, { note: nom, mots }))),
    ...I.videos.map(([titre, texte, i, page]) => entree('video', titre, texte, u(i, page), { note: NOMS[i] })),
  ];
  vocabulaire = new Map();
  for (const e of entrees) for (const m of new Set(`${e.T} ${e.K} ${e.X}`.split(' '))) if (m.length > 2) vocabulaire.set(m, (vocabulaire.get(m) || 0) + (e.T.includes(` ${m} `) || e.K.includes(` ${m} `) ? 3 : 1));
}
async function preparerTextes() {
  if (passages) return;
  await preparer();
  const T = await charger('textes.js', 'TEXTES');
  const I = window.INDEX, titreDe = (id, ch) => ch && (I.etudes.find(o => o.id === id)?.chapitres.find(c => c[0] === ch)?.[1] ?? I.chapitres.find(x => x[4] === ch && I.notions[x[2]]?.[0] === id)?.[0]);
  passages ??= [...I.notions, ...I.etudes.map(o => [o.id, o.nom])].flatMap(([id, nom]) => T[id].map(([repere, ch, texte]) => {
    const c = titreDe(id, ch);
    return { type: 'passage', titre: c ? `${nom}, chapitre ${ch} : ${c}` : nom, texte, url: `${id}/cours.html#${repere}`, T: ' ', K: ' ', X: ` ${simple(texte)} ` };
  }));
  return true;
}

/* ---------- Chercher ---------- */
// Un mot inconnu du site est remplacé par le plus proche : « Rouseau » devient « rousseau ».
function corriger(mot) {
  if (mot.length < 4 || [...vocabulaire.keys()].some(m => m.startsWith(mot))) return mot;
  const max = mot.length < 7 ? 1 : 2;
  let mieux = mot, note = Infinity;
  for (const [m, n] of vocabulaire) {
    const d = distance(mot, m, max) + (m[0] !== mot[0] ? .5 : 0) - Math.min(n, 60) / 200;
    if (d <= max && d < note) { note = d; mieux = m; }
  }
  return mieux;
}
const present = (t, m, plein, debut) => t.includes(` ${m} `) || t.includes(` ${m}s `) || t.includes(` ${m}x `) ? plein : m.length > 2 && t.includes(` ${m}`) ? debut : 0;

function noter(e, mots, phrase) {
  let total = 0, trouves = 0;
  for (const m of mots) {
    const n = Math.max(present(e.T, m, 12, 8), present(e.K, m, 9, 4), present(e.X, m, 3, 1.5));
    if (n) { trouves++; total += n; }
  }
  if (!trouves) return null;
  if (e.T.replace(/^ (?:le|la|les|l) /, ' ') === ` ${phrase} `) total += 30; else if (e.T.startsWith(` ${phrase}`)) total += 12; else if (e.T.includes(` ${phrase}`)) total += 9;
  if (mots.length > 1 && e.X.includes(` ${phrase}`)) total += 8;
  total += 5 * trouves / e.T.trim().split(' ').length + (e.large || 0) * .4;
  return [total * GROUPES[e.type][1] * (e.poids || 1), trouves];
}
function chercher(question) {
  const bruts = simple(question).split(' ').filter(Boolean);
  if (!bruts.length || !entrees) return null;
  let mots = bruts.filter(m => !VIDES.has(m));
  if (!mots.length) mots = bruts;
  const justes = mots.map(corriger), corrige = justes.some((m, i) => m !== mots[i]);
  const cherches = justes.map(racine), phrase = corrige || mots.length === 1 ? justes.join(' ') : bruts.join(' ').replace(/^(?:le|la|les|l|un|une|des|du|d) /, '');
  const notes = [];
  for (const e of passages ? [...entrees, ...passages] : entrees) { const n = noter(e, cherches, phrase); if (n) notes.push([e, ...n]); }
  const complets = notes.filter(n => n[2] === cherches.length);
  // Une question entière touche souvent deux notions : on les garde même si chacune ne répond qu'à une partie des mots.
  const approche = !complets.some(n => n[0].type !== 'notion');
  const seuil = approche ? Math.max(1, Math.max(0, ...notes.filter(n => n[0].type !== 'notion').map(n => n[2]))) : cherches.length;
  const retenus = notes.filter(n => n[2] >= (n[0].type === 'notion' ? 1 : seuil) && (n[0].type !== 'notion' || n[2] === cherches.length || n[1] > 9));
  const groupes = {};
  for (const [e, score] of retenus.sort((a, b) => b[1] - a[1])) (groupes[e.type] ??= { type: e.type, nom: GROUPES[e.type][0], score, liste: [] }).liste.push(e);
  return { groupes: Object.values(groupes).sort((a, b) => b.score - a.score), mots: cherches, corrige: corrige && justes.join(' '), approche: approche && cherches.length > 1, total: retenus.length };
}

/* ---------- Afficher ---------- */
const el = (balise, attributs = {}, ...enfants) => {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
  e.append(...enfants.flat().filter(x => x != null && x !== ''));
  return e;
};
// Met en évidence les mots trouvés ; dans un texte long, ne garde que ce qui les entoure.
function eclairer(texte, mots, long = Infinity) {
  let debut = 0;
  const trouve = m => { const s = simple(m); return mots.some(q => q.length > 2 ? s.startsWith(q) : s === q); };
  if (texte.length > long) {
    const premier = [...texte.matchAll(/[\p{L}\p{N}]+/gu)].find(m => trouve(m[0]));
    if (premier && premier.index > long * .6) debut = texte.lastIndexOf(' ', premier.index - long * .35) + 1;
  }
  let extrait = texte.slice(debut, debut + long);
  if (debut + long < texte.length) extrait = extrait.replace(/\s+\S*$/, '') + '…';
  const sortie = debut ? ['…'] : [];
  let i = 0;
  for (const m of extrait.matchAll(/[\p{L}\p{N}]+/gu)) if (trouve(m[0])) { sortie.push(extrait.slice(i, m.index), el('mark', {}, m[0])); i = m.index + m[0].length; }
  sortie.push(extrait.slice(i));
  return sortie;
}
function ligne(e, mots) {
  return el('li', { class: `trouve t-${e.type}` },
    el('a', { href: RACINE + e.url }, el('strong', {}, eclairer(e.titre, mots, e.type === 'citation' ? 260 : 400)), e.note ? el('small', {}, e.note) : ''),
    e.texte ? el('p', {}, eclairer(e.texte, mots, 230)) : '',
    e.liens?.length > 1 || e.type === 'oeuvre' || e.type === 'auteur' ? el('p', { class: 'aussi' }, e.type === 'notion' ? '' : el('span', {}, 'Dans : '), e.liens.map(([u, nom]) => el('a', { href: RACINE + u }, nom))) : '');
}

window.Recherche = { preparer, preparerTextes, chercher, simple, el, eclairer, RACINE };

/* ---------- La page recherche.html ---------- */
const zone = document.getElementById('resultats');
if (zone) {
  const champ = document.querySelector('#recherche input'), etat = document.getElementById('etat-recherche'), filtres = document.getElementById('filtres');
  let filtre = '';
  const lire = () => { const p = new URLSearchParams(location.search); champ.value = p.get('q') || ''; filtre = p.get('type') || ''; };
  const noterAdresse = () => {
    const p = new URLSearchParams();
    if (champ.value.trim()) p.set('q', champ.value.trim());
    if (filtre) p.set('type', filtre);
    try { history.replaceState(null, '', p.size ? `?${p}` : location.pathname); } catch { /* page ouverte depuis un dossier */ }
  };
  function montrer() {
    const q = champ.value.trim(), r = q && chercher(q);
    document.title = `${q ? `« ${q} »` : 'Rechercher'} – Bac Philo`;
    document.getElementById('idees').hidden = !!q;
    if (!r) { zone.replaceChildren(); filtres.replaceChildren(); etat.textContent = ''; return; }
    if (filtre && !r.groupes.some(g => g.type === filtre)) filtre = '';
    etat.replaceChildren(!r.total ? `Rien pour « ${q} ». Essaie un seul mot, ou un mot plus courant.`
      : (r.corrige ? `Résultats pour « ${r.corrige} ». ` : '') + (r.approche ? 'Aucun résultat ne réunit tous ces mots. Voici les plus proches.' : `${r.total} résultat${r.total > 1 ? 's' : ''}${passages ? '' : '. Le texte des cours arrive…'}`));
    filtres.replaceChildren(...(r.groupes.length > 1 ? [{ type: '', nom: 'Tout', liste: { length: r.total } }, ...r.groupes] : []).map(g => {
      const b = el('button', { type: 'button', class: 'puce', 'aria-pressed': String(g.type === filtre) }, `${g.nom} (${g.liste.length})`);
      b.onclick = () => { filtre = g.type; noterAdresse(); montrer(); scrollTo(0, 0); };
      return b;
    }));
    zone.replaceChildren(...r.groupes.filter(g => !filtre || g.type === filtre).map(g => {
      const max = filtre ? 60 : g.type === 'outil' ? 5 : 4, ul = el('ul', {}, g.liste.slice(0, max).map(e => ligne(e, r.mots)));
      const reste = g.liste.length - max;
      const plus = reste > 0 && el('button', { type: 'button', class: 'plus' }, filtre ? `Afficher les ${reste} autres` : `Voir les ${g.liste.length} résultats`);
      if (plus) plus.onclick = () => { if (filtre) { ul.append(...g.liste.slice(max).map(e => ligne(e, r.mots))); plus.remove(); } else { filtre = g.type; noterAdresse(); montrer(); scrollTo(0, 0); } };
      return el('section', { class: 'groupe-resultats' }, el('h2', {}, g.nom), ul, plus || '');
    }));
  }
  const panne = () => { etat.textContent = 'La recherche n’a pas pu se charger. Vérifie ta connexion, puis recharge la page.'; };
  const lancer = () => preparer().then(() => { montrer(); return preparerTextes(); }).then(neuf => neuf && montrer()).catch(panne);
  let attente;
  champ.addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(() => { filtre = ''; noterAdresse(); if (entrees) montrer(); }, 120); });
  champ.form.onsubmit = e => { e.preventDefault(); champ.blur(); };
  document.querySelectorAll('#idees a').forEach(a => { a.onclick = e => { e.preventDefault(); champ.value = new URL(a.href).searchParams.get('q'); noterAdresse(); montrer(); champ.focus(); }; });
  addEventListener('popstate', () => { lire(); montrer(); });
  lire(); if (!champ.value) champ.focus();
  lancer();
}

/* ---------- Les suggestions de l'accueil ---------- */
const liste = document.getElementById('suggestions');
if (liste) {
  const form = document.getElementById('recherche'), champ = form.querySelector('input');
  let retour = false; // Échap rend la main au champ sans rouvrir la liste
  const fermer = () => { liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); };
  const adresse = () => `${RACINE}recherche.html?q=${encodeURIComponent(champ.value.trim())}`;
  function montrer() {
    const q = champ.value.trim(), r = q.length > 1 && chercher(q);
    if (!r) return fermer();
    // D'abord le meilleur de chaque genre, pour montrer tout ce que le mot peut ouvrir.
    const choix = r.groupes.flatMap(g => g.liste.slice(0, g.type === 'notion' || g.type === 'auteur' ? 2 : 1)).slice(0, 7);
    liste.replaceChildren(...choix.map(e => el('li', {}, el('a', { href: RACINE + e.url }, el('span', {}, eclairer(e.titre, r.mots, 90)), el('small', {}, GROUPES[e.type][0] + (e.note ? ` · ${e.note}` : ''))))),
      el('li', { class: 'tous' }, el('a', { href: adresse() }, r.total ? 'Voir tous les résultats' : 'Chercher dans le texte des cours')));
    liste.hidden = false; champ.setAttribute('aria-expanded', 'true');
  }
  champ.addEventListener('focus', () => retour || preparer().then(() => champ.value && document.activeElement === champ && montrer(), () => {}));
  champ.addEventListener('input', () => preparer().then(montrer, () => {}));
  form.addEventListener('submit', e => { e.preventDefault(); if (champ.value.trim()) location.href = adresse(); });
  form.addEventListener('keydown', e => {
    if (e.key === 'Escape') { fermer(); retour = true; champ.focus(); retour = false; return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' || liste.hidden) return;
    e.preventDefault();
    const suite = [champ, ...liste.querySelectorAll('a')], i = suite.indexOf(document.activeElement);
    suite[(i + (e.key === 'ArrowDown' ? 1 : -1) + suite.length) % suite.length].focus();
  });
  document.addEventListener('pointerdown', e => { if (!form.contains(e.target)) fermer(); });
  form.addEventListener('focusout', e => { if (e.relatedTarget && !form.contains(e.relatedTarget)) fermer(); });
}
})();
