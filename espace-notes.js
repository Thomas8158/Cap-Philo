// « Mon espace », la vue « Mes notes » : toutes les annotations des 17 notions, à filtrer, corriger, effacer et exporter.
(() => {
const { el, NOTIONS, adresse } = window.Site, { PAGES, STYLES, propre, abreger, enTexte, telecharger, imprimer } = window.Annotations;
const { bouton, garder, relire } = window.Exercices;
const zone = document.getElementById('jeu'), IDS = Object.keys(NOTIONS);
const titre = (nom, sousTitre) => el('header', {}, el('h1', { tabindex: '-1' }, nom), el('p', { class: 'note' }, sousTitre));
const Espace = window.Espace = { titre, notesDe: n => { F.notion = n; F.style = F.mot = ''; F.ecrites = false; } };

const cle = (n, p) => `notes:${n}/${p}`;
const toutes = () => IDS.flatMap(n => Object.keys(PAGES).flatMap(p => (relire(cle(n, p)) || []).filter(a => a && STYLES[a.style]).map(a => ({ a: { ...a, note: a.note || '' }, p, n }))));
const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, '\'').toLowerCase();
const F = { notion: '', style: '', mot: '', ecrites: false }; // les filtres
const PAR_LOT = 60; let combien = PAR_LOT;

const gardee = (x, style = F.style) => (!F.notion || x.n === F.notion) && (!style || x.a.style === style) && (!F.ecrites || x.a.note.trim()) && (!F.mot || simple(`${x.a.texte} ${x.a.note} ${x.a.titre || ''}`).includes(simple(F.mot.trim())));
// On relit toujours avant d'écrire : la même notion peut être ouverte dans un autre onglet.
const modifier = ({ a, p, n }, faire) => garder(cle(n, p), faire(relire(cle(n, p)) || []).length ? faire(relire(cle(n, p)) || []) : null);
const changer = (x, quoi) => { Object.assign(x.a, quoi); modifier(x, l => l.map(y => y.id === x.a.id ? { ...y, ...quoi } : y)); };

const annonce = el('div', { class: 'annonce', role: 'status' }); let minuteur;
function dire(texte, action, faire) {
  annonce.replaceChildren(texte, action ? el('button', { type: 'button', onclick: () => { annonce.classList.remove('visible'); faire(); } }, action) : '');
  annonce.classList.add('visible'); clearTimeout(minuteur); minuteur = setTimeout(() => annonce.classList.remove('visible'), action ? 9000 : 3500);
}
function effacer(x) {
  const avant = relire(cle(x.n, x.p)) || [], rang = avant.findIndex(y => y.id === x.a.id), retire = avant[rang];
  if (!retire) return lister();
  modifier(x, l => l.filter(y => y.id !== x.a.id)); lister();
  dire(x.a.note.trim() ? 'Passage et note effacés.' : 'Passage effacé.', 'Annuler', () => { modifier(x, l => l.some(y => y.id === retire.id) ? l : [...l.slice(0, rang), retire, ...l.slice(rang)]); lister(); });
}

function billet(x) {
  const zoneNote = el('textarea', { rows: 1, placeholder: 'Écrire une note', 'aria-label': `Ma note sur « ${abreger(x.a.texte, 60)} »`, oninput: () => { changer(x, { note: zoneNote.value }); ajuster(); } });
  const ajuster = () => { zoneNote.style.height = 'auto'; zoneNote.style.height = zoneNote.scrollHeight + 2 + 'px'; };
  zoneNote.value = x.a.note; requestAnimationFrame(ajuster);
  const boite = el('article', { class: `billet carte-${x.a.style}`, 'data-carte': x.a.id },
    el('label', { class: 'type' }, el('span', { class: 'hors-vue' }, 'Sorte d’annotation'), el('select', { onchange: e => { boite.classList.replace(`carte-${x.a.style}`, `carte-${e.target.value}`); changer(x, { style: e.target.value }); compter(); } },
      Object.entries(STYLES).map(([s, { nom }]) => el('option', { value: s, selected: s === x.a.style }, nom)))),
    el('p', { class: 'extrait' }, abreger(x.a.texte, 420)), zoneNote,
    el('p', { class: 'gestes' }, x.a.perdu ? el('span', {}, 'Ce passage du cours a changé.') : el('a', { href: `${adresse(x.n, x.p)}#an-${x.a.id}` }, 'Voir dans le cours'), bouton('Effacer', () => effacer(x), '')));
  return boite;
}

let liste, filtres, resultat, exports;
const compter = () => {
  const base = toutes().filter(x => gardee(x, '')), types = Object.keys(STYLES).filter(s => base.some(x => x.a.style === s));
  if (F.style && !types.includes(F.style)) F.style = '';
  filtres.replaceChildren(...(types.length > 1 ? ['', ...types] : []).map(s => bouton([s ? el('span', { class: 'pastille' }) : null, `${s ? STYLES[s].nom : 'Tout'} (${s ? base.filter(x => x.a.style === s).length : base.length})`], () => { F.style = s; combien = PAR_LOT; lister(); filtres.querySelector('[aria-pressed=true]')?.focus(); }, s && `filtre-${s}`, { 'aria-pressed': String(s === F.style) })));
};
function lister() {
  compter();
  const trouvees = toutes().filter(x => gardee(x)), montrees = trouvees.slice(0, combien), sortie = [];
  let notion, partie, boite;
  for (const x of montrees) {
    if (x.n !== notion) { boite = el('section', { class: 'notes-notion' }, el('h2', {}, NOTIONS[x.n])); sortie.push(boite); partie = null; }
    const p = [PAGES[x.p], x.a.titre].filter(Boolean).join(' · ');
    if (p !== partie) boite.append(el('h3', {}, p));
    notion = x.n; partie = p; boite.append(billet(x));
  }
  resultat.textContent = trouvees.length ? `${trouvees.length} annotation${trouvees.length > 1 ? 's' : ''}` : 'Aucune annotation ne correspond à ces filtres.';
  exports.hidden = !trouvees.length;
  liste.replaceChildren(...sortie, trouvees.length > combien ? el('p', { class: 'suite' }, bouton(`Afficher la suite (${trouvees.length - combien})`, () => { combien += PAR_LOT; lister(); }, 'bouton secondaire')) : '');
}
function exporter(format) {
  const choix = toutes().filter(x => gardee(x)), nom = F.notion ? `${NOTIONS[F.notion]} : mes notes` : 'Mes notes de philosophie';
  const prets = choix.map(({ a, p, n }) => ({ a, p, n: F.notion ? '' : NOTIONS[n] }));
  if (format === 'papier') return imprimer(nom, prets);
  telecharger(`${F.notion ? `${F.notion}-` : ''}mes-notes.${format}`, enTexte(nom, prets, format)); dire('Fichier téléchargé.');
}

Espace.notes = () => {
  if (!annonce.isConnected) document.body.append(annonce);
  const tout = toutes(), utiles = IDS.filter(n => tout.some(x => x.n === n));
  if (F.notion && !utiles.includes(F.notion)) F.notion = '';
  if (!tout.length) {
    zone.replaceChildren(titre('Mes notes', 'Tout ce que tu surlignes et notes dans les 17 notions se retrouve ici.'), el('div', { class: 'vide-espace' },
      el('p', {}, 'Tu n’as encore rien annoté. Ouvre un cours et sélectionne un passage : tu peux le surligner, l’entourer ou y attacher une note.'),
      el('ul', { class: 'legende-notes' }, ['idee', 'citation', 'exemple', 'probleme'].map(s => el('li', { class: `filtre-${s}` }, el('span', { class: 'pastille' }), STYLES[s].nom))),
      el('p', { class: 'suite' }, el('a', { class: 'bouton', href: 'index.html#notions' }, 'Choisir un cours'))));
    return;
  }
  liste = el('div', { class: 'toutes-notes' }); filtres = el('div', { class: 'filtres', role: 'group', 'aria-label': 'Filtrer par sorte d’annotation' }); resultat = el('p', { class: 'nombre-notes', role: 'status' });
  exports = el('p', { class: 'exports' }, el('span', {}, 'Exporter cette liste : '), bouton('Imprimer ou PDF', () => exporter('papier'), 'discret'), bouton('Texte', () => exporter('txt'), 'discret'), bouton('Markdown', () => exporter('md'), 'discret'));
  const relancer = () => { combien = PAR_LOT; lister(); };
  zone.replaceChildren(titre('Mes notes', 'Tout ce que tu as surligné et noté, dans l’ordre des cours. Tu peux corriger ou effacer ici : le cours suit.'),
    el('div', { class: 'recherche-notes' },
      el('label', {}, 'Notion', el('select', { onchange: e => { F.notion = e.target.value; relancer(); } }, el('option', { value: '' }, 'Les 17 notions'), utiles.map(n => el('option', { value: n, selected: n === F.notion }, NOTIONS[n])))),
      el('label', {}, 'Un mot', el('input', { type: 'search', value: F.mot, placeholder: 'Dans le passage ou la note', oninput: e => { F.mot = e.target.value; relancer(); } })),
      el('label', { class: 'case' }, el('input', { type: 'checkbox', checked: F.ecrites, onchange: e => { F.ecrites = e.target.checked; relancer(); } }), 'Seulement avec une note écrite')),
    filtres, el('div', { class: 'tete-notes' }, resultat, exports), liste, el('p', { class: 'aide' }, window.Compte.phrase('Tes notes')));
  lister();
};
})();
