// Surligner, entourer, annoter une page de cours, puis relire et exporter ses notes.
// Tout est écrit dans le navigateur de l'élève (localStorage) ; compte.js s'occupe de l'envoi si l'élève a un compte.
(() => {
const main = document.querySelector('main');
const [notion, page] = decodeURI(location.pathname).replace(/\.html$/, '').split('/').slice(-2);
const PAGES = { cours: 'Cours complet', 'cours-allege': 'Cours allégé', auteurs: 'Auteurs', fiche: 'Fiche' };
const STYLES = {
  idee: { nom: 'Idée clé, thèse', court: 'Idée clé' },
  citation: { nom: 'Citation, œuvre', court: 'Citation' },
  exemple: { nom: 'Exemple, contre-exemple', court: 'Exemple' },
  probleme: { nom: 'Ce qui me pose problème', court: 'Problème' },
  entoure: { nom: 'Entouré', court: 'Entourer' },
  souligne: { nom: 'Souligné', court: 'Souligner' },
  avant: { nom: 'Mis en avant', court: 'Mettre en avant' },
  note: { nom: 'Note seule', court: 'Note' },
};
const BLOCS = 'p, li, dt, dd, h1, h2, h3, h4, h5, td, th, summary, blockquote, footer';
const nomNotion = document.querySelector('.entete nav').getAttribute('aria-label');

/* ---------- Petits outils ---------- */
const el = (balise, attributs = {}, ...enfants) => {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...enfants.filter(x => x != null));
  return e;
};
const icone = d => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'pic');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p);
  return s;
};
const memoire = {}; // secours si le navigateur refuse localStorage (navigation privée)
const lire = cle => { try { return JSON.parse(localStorage.getItem(cle)) ?? memoire[cle]; } catch { return memoire[cle]; } };
const ecrire = (cle, valeur) => { memoire[cle] = valeur; try { localStorage.setItem(cle, JSON.stringify(valeur)); document.dispatchEvent(new Event('sauvegarde')); return true; } catch { return false; } };

const annonce = el('div', { class: 'annonce', role: 'status' });
let minuteur;
function dire(texte, action, faire) {
  annonce.replaceChildren(texte, ...(action ? [el('button', { type: 'button', onclick: () => { faire(); annonce.classList.remove('visible'); } }, action)] : []));
  annonce.classList.add('visible');
  clearTimeout(minuteur);
  minuteur = setTimeout(() => annonce.classList.remove('visible'), action ? 7000 : 3500);
}

const dock = el('div', { class: 'dock', role: 'group', 'aria-label': 'Outils de lecture' });

/* ---------- Placer un passage dans la page ----------
   Un passage est retenu par la partie qui le contient, sa position en caractères et son texte :
   si le cours est corrigé plus tard, on retrouve le passage par son texte. */
const conteneur = id => (id && document.getElementById(id)) || main;

function envelopper(racine, debut, fin, creer) {
  const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const touches = [];
  for (let pos = 0, n; (n = marche.nextNode()) && pos < fin; pos += n.length)
    if (pos + n.length > debut && n.data.trim()) touches.push([n, Math.max(0, debut - pos), Math.min(n.length, fin - pos)]);
  return touches.map(([n, a, b]) => {
    if (b < n.length) n.splitText(b);
    if (a) n = n.splitText(a);
    const e = creer();
    n.replaceWith(e); e.append(n);
    return e;
  });
}
const devoiler = e => { const p = e.parentNode; e.replaceWith(...e.childNodes); p.normalize(); };

function situer(plage) {
  const depart = plage.commonAncestorContainer;
  const c = (depart.nodeType === 1 ? depart : depart.parentElement).closest('main [id]') || main;
  const avant = document.createRange();
  avant.selectNodeContents(c); avant.setEnd(plage.startContainer, plage.startOffset);
  const brut = plage.toString(), tout = c.textContent, lettre = i => /[\p{L}\p{N}]/u.test(tout[i] || ' ');
  let debut = avant.toString().length + brut.length - brut.trimStart().length, fin = debut + brut.trim().length;
  if (fin > debut) { // on ne coupe jamais un mot en deux
    while (lettre(debut) && lettre(debut - 1)) debut--;
    while (lettre(fin - 1) && lettre(fin)) fin++;
  }
  return { ancre: c === main ? '' : c.id, debut, fin, texte: tout.slice(debut, fin) };
}
function retrouver(a) {
  for (const c of new Set([conteneur(a.ancre), main])) {
    const t = c.textContent;
    if (c === conteneur(a.ancre) && t.slice(a.debut, a.fin) === a.texte) return [c, a.debut];
    let mieux = -1;
    for (let i = t.indexOf(a.texte); i >= 0; i = t.indexOf(a.texte, i + 1))
      if (mieux < 0 || Math.abs(i - a.debut) < Math.abs(mieux - a.debut)) mieux = i;
    if (mieux >= 0) return [c, mieux];
  }
}
function titreDe(noeud) {
  const partie = noeud.closest('article, section');
  return partie?.querySelector('h3, h2')?.textContent.trim() || nomNotion;
}

/* ---------- Les annotations ---------- */
const cle = p => `notes:${notion}/${p}`;
let notes = lire(cle(page)) || [];
let averti = false;
const morceaux = id => [...main.querySelectorAll(`[data-an="${id}"]`)];

function enregistrer() {
  if (!ecrire(cle(page), notes) && !averti) { averti = true; dire('Ton navigateur bloque l’enregistrement : exporte tes notes avant de fermer la page.'); }
  compter();
}
function dessiner(a) {
  morceaux(a.id).forEach(devoiler);
  const lieu = retrouver(a);
  a.perdu = !lieu;
  if (!lieu) return;
  const pieces = envelopper(lieu[0], lieu[1], lieu[1] + a.texte.length, () => el('span', { class: `an an-${a.style}`, 'data-an': a.id }));
  pieces.forEach((p, i) => {
    const bloc = p.closest(BLOCS);
    if (pieces[i - 1]?.closest(BLOCS) !== bloc) p.classList.add('an-debut');
    if (pieces[i + 1]?.closest(BLOCS) !== bloc) p.classList.add('an-fin');
  });
  if (a.note) pieces.at(-1)?.classList.add('an-notee');
}
function ajouter(lieu, style) {
  const a = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), style, ...lieu, note: '' };
  notes.push(a); dessiner(a);
  const p = morceaux(a.id)[0];
  a.titre = p ? titreDe(p) : nomNotion;
  enregistrer(); lister();
  return a;
}
function changer(a, style) { a.style = style; dessiner(a); enregistrer(); lister(); }
function effacer(a) {
  morceaux(a.id).forEach(devoiler);
  notes = notes.filter(x => x !== a);
  enregistrer(); lister();
  dire(a.note ? 'Passage et note effacés.' : 'Passage effacé.', 'Annuler', () => { notes.push(a); dessiner(a); enregistrer(); lister(); });
}
function dansLOrdre(liste) {
  const rang = a => { const p = morceaux(a.id)[0]; return p ? [...main.querySelectorAll('.an')].indexOf(p) : Infinity; };
  return liste.map(a => [rang(a), a]).sort((x, y) => x[0] - y[0] || 0).map(x => x[1]);
}

/* ---------- Barre qui apparaît sur une sélection ---------- */
const barre = el('div', { class: 'barre-notes', role: 'toolbar', 'aria-label': 'Annoter ce passage', hidden: true });
let lieuChoisi = null, noteChoisie = null;
barre.addEventListener('pointerdown', e => e.preventDefault()); // garde la sélection
const bouton = (style, contenu) => el('button', { type: 'button', class: `choix choix-${style}`, 'data-style': style, title: STYLES[style].nom, onclick: () => choisir(style) }, ...contenu);
const effaceur = el('button', { type: 'button', class: 'choix', onclick: () => { const a = noteChoisie; cacherBarre(); effacer(a); } }, 'Effacer');
barre.append(
  el('div', { class: 'rang-choix' }, ...['idee', 'citation', 'exemple', 'probleme'].map(s => bouton(s, [el('span', { class: 'pastille' }), STYLES[s].court]))),
  el('div', { class: 'rang-choix' }, ...['entoure', 'souligne', 'avant'].map(s => bouton(s, [el('span', { class: `an an-debut an-fin an-${s}` }, STYLES[s].court)])),
    bouton('note', [icone('M4 20h4L19 9l-4-4L4 16v4M13 7l4 4'), 'Note']), effaceur),
);
function choisir(style) {
  let a = noteChoisie;
  if (a) { if (style !== 'note') changer(a, style); }
  else a = ajouter(lieuChoisi, style);
  getSelection().removeAllRanges(); cacherBarre();
  if (style === 'note') ouvrirNote(a);
}
function montrerBarre(rect) {
  barre.hidden = false;
  effaceur.hidden = !noteChoisie;
  barre.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', noteChoisie?.style === b.dataset.style));
  if (matchMedia('(max-width: 700px), (pointer: coarse)').matches) { barre.style.cssText = ''; return; } // en bas, voir le CSS
  const l = barre.offsetWidth, h = barre.offsetHeight;
  barre.style.left = Math.max(8, Math.min(innerWidth - l - 8, rect.left + rect.width / 2 - l / 2)) + 'px';
  barre.style.top = (rect.top - h - 10 > 60 ? rect.top - h - 10 : Math.min(innerHeight - h - 8, rect.bottom + 10)) + 'px';
}
function cacherBarre() { barre.hidden = true; lieuChoisi = noteChoisie = null; }

function surSelection() {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) { if (!noteChoisie) cacherBarre(); return; }
  const plage = s.getRangeAt(0);
  if (!main.contains(plage.commonAncestorContainer)) return;
  const lieu = situer(plage);
  if (lieu.texte.length < 2) return;
  noteChoisie = null; lieuChoisi = lieu; plusNote.hidden = true;
  montrerBarre(plage.getBoundingClientRect());
}
let attente, appuye = false;
const bientot = () => { clearTimeout(attente); attente = setTimeout(() => appuye || surSelection(), 200); };
document.addEventListener('pointerdown', e => { appuye = e.pointerType === 'mouse'; if (noteChoisie && !barre.contains(e.target)) cacherBarre(); });
document.addEventListener('pointerup', () => { appuye = false; bientot(); });
document.addEventListener('selectionchange', bientot);
addEventListener('scroll', () => { if (noteChoisie) cacherBarre(); else if (!barre.hidden) surSelection(); }, { passive: true });
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!barre.hidden) { getSelection().removeAllRanges(); cacherBarre(); }
  else if (!panneau.hidden && !exporteur.open) { fermer(); ouvreur.focus(); }
});

/* ---------- Bouton « + Note » à côté du paragraphe ---------- */
const plusNote = el('button', { type: 'button', class: 'plus-note', hidden: true, title: 'Ajouter une note à ce passage', 'aria-label': 'Ajouter une note à ce passage', onclick: () => {
  const plage = document.createRange(); plage.selectNodeContents(blocVise);
  const lieu = situer(plage), deja = notes.find(a => a.ancre === lieu.ancre && a.debut === lieu.debut && a.fin === lieu.fin);
  plusNote.hidden = true;
  ouvrirNote(deja || ajouter(lieu, 'note'));
} }, '+');
let blocVise;
function viser(cible) {
  const bloc = cible.closest?.('main :is(p, li, dd, td, blockquote)');
  if (!bloc || bloc.closest('header, .videos, .sources') || bloc.querySelector('p, li, dl') || !bloc.textContent.trim() || !barre.hidden) return;
  blocVise = bloc;
  const r = bloc.getBoundingClientRect(), m = (bloc.closest('td') ? bloc : bloc.closest('.retenir, .bilan, .plan, .definition') || bloc).getBoundingClientRect();
  plusNote.hidden = false;
  plusNote.style.top = r.top + scrollY + 'px';
  plusNote.style.left = Math.max(2, m.left - 40) + scrollX + 'px';
}
main.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') viser(e.target); });

main.addEventListener('click', e => {
  const an = e.target.closest('.an');
  if (!an || e.target.closest('a, .trou') || !getSelection().isCollapsed) {
    if (matchMedia('(pointer: coarse)').matches && !e.target.closest('a, button, summary, .trou')) viser(e.target);
    return;
  }
  if (an.closest('summary')) e.preventDefault();
  const a = notes.find(x => x.id === an.dataset.an);
  if (!a) return;
  noteChoisie = a; montrerBarre(an.getBoundingClientRect());
  if (a.note && !panneau.hidden) montrerCarte(a);
});

/* ---------- Panneau « Mes notes » ---------- */
let filtre = '', portee = 'page';
const compteur = el('span', { class: 'compteur' });
const ouvreur = el('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'mes-notes', onclick: () => panneau.hidden ? ouvrir() : fermer() },
  icone('M5 3h14v18H5zM9 8h6M9 12h6M9 16h3'), 'Mes notes', compteur);
dock.append(ouvreur);
const listeNotes = el('div', { class: 'liste-notes' });
const filtres = el('div', { class: 'filtres', role: 'group', 'aria-label': 'Filtrer par type' });
const portees = el('div', { class: 'portees', role: 'group', 'aria-label': 'Quelles pages' },
  ...[['page', 'Cette page'], ['notion', 'Toute la notion']].map(([v, t]) => el('button', { type: 'button', 'data-v': v, onclick: () => { portee = v; lister(); } }, t)));
const caseSite = el('input', { type: 'checkbox', onchange: e => { ecrire('notes:sans-site', e.target.checked); appliquerSite(); } });
const appliquerSite = () => { caseSite.checked = !!lire('notes:sans-site'); document.body.classList.toggle('sans-surlignage', caseSite.checked); };
const panneau = el('aside', { id: 'mes-notes', class: 'panneau', 'aria-label': 'Mes surlignages et mes notes', hidden: true },
  el('header', {}, el('h2', {}, 'Mes notes'), el('button', { type: 'button', class: 'fermer', 'aria-label': 'Fermer', onclick: () => { fermer(); ouvreur.focus(); } }, '×')),
  portees, filtres, listeNotes,
  el('footer', {},
    el('label', {}, caseSite, ' Masquer le surlignage du site'),
    el('button', { type: 'button', class: 'bouton', onclick: () => ouvrirExport() }, 'Exporter ma version')),
);

const tout = () => Object.keys(PAGES).flatMap(p => (p === page ? dansLOrdre(notes) : lire(cle(p)) || []).map(a => ({ a, p })));
function compter() {
  const n = tout().length;
  compteur.textContent = n || '';
  compteur.hidden = !n;
}
function ouvrir() { panneau.hidden = false; ouvreur.setAttribute('aria-expanded', 'true'); document.body.classList.add('avec-panneau'); lister(); }
function fermer() { panneau.hidden = true; ouvreur.setAttribute('aria-expanded', 'false'); document.body.classList.remove('avec-panneau'); }
function montrerCarte(a, ecrireNote) {
  const c = listeNotes.querySelector(`[data-carte="${a.id}"]`);
  if (!c) return;
  c.scrollIntoView({ block: 'nearest' });
  c.classList.add('visee'); setTimeout(() => c.classList.remove('visee'), 1500);
  if (ecrireNote) c.querySelector('textarea').focus({ preventScroll: true });
}
function ouvrirNote(a) { filtre = ''; portee = 'page'; ouvrir(); montrerCarte(a, true); }
function allerA(a) {
  const p = morceaux(a.id)[0];
  if (!p) return;
  for (let d = p.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  if (innerWidth < 1100) fermer();
  p.scrollIntoView({ block: 'center' });
  morceaux(a.id).forEach(x => { x.classList.add('an-visee'); setTimeout(() => x.classList.remove('an-visee'), 1800); });
}
function carte({ a, p }) {
  const ici = p === page;
  const zone = el('textarea', { rows: 1, placeholder: 'Écrire une note', 'aria-label': 'Ma note sur ce passage' });
  zone.value = a.note;
  const ajuster = () => { zone.style.height = 'auto'; zone.style.height = zone.scrollHeight + 2 + 'px'; };
  zone.addEventListener('input', () => { a.note = zone.value; ajuster(); if (ici) { enregistrer(); morceaux(a.id).at(-1)?.classList.toggle('an-notee', !!a.note.trim()); } else modifierAilleurs(p, a); });
  requestAnimationFrame(ajuster);
  const extrait = a.texte.replace(/\s+/g, ' ');
  return el('article', { class: `billet carte-${a.style}`, 'data-carte': a.id },
    el('p', { class: 'type' }, STYLES[a.style].nom),
    el('p', { class: 'extrait' }, extrait.length > 220 ? extrait.slice(0, 210) + '…' : extrait),
    zone,
    el('p', { class: 'gestes' },
      a.perdu ? el('span', {}, 'Ce passage du cours a changé.')
        : ici ? el('button', { type: 'button', onclick: () => allerA(a) }, 'Voir le passage')
        : el('a', { href: `${p}.html#an-${a.id}` }, 'Voir le passage'),
      el('button', { type: 'button', onclick: () => ici ? effacer(a) : effacerAilleurs(p, a) }, 'Effacer')),
  );
}
function modifierAilleurs(p, a) { ecrire(cle(p), (lire(cle(p)) || []).map(x => x.id === a.id ? a : x)); }
function effacerAilleurs(p, a) {
  const avant = lire(cle(p)); ecrire(cle(p), avant.filter(x => x.id !== a.id)); compter(); lister();
  dire('Passage effacé.', 'Annuler', () => { ecrire(cle(p), avant); compter(); lister(); });
}
function lister() {
  if (panneau.hidden) return;
  portees.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === portee));
  const base = tout().filter(x => portee === 'notion' || x.p === page);
  const types = Object.keys(STYLES).filter(s => base.some(x => x.a.style === s));
  if (!types.includes(filtre)) filtre = '';
  filtres.replaceChildren(...(types.length > 1 ? ['', ...types] : []).map(s => el('button', { type: 'button', class: s && `filtre-${s}`, 'aria-pressed': String(s === filtre), onclick: () => { filtre = s; lister(); } },
    s ? el('span', { class: 'pastille' }) : null, `${s ? STYLES[s].nom : 'Tout'} (${s ? base.filter(x => x.a.style === s).length : base.length})`)));
  const liste = base.filter(x => !filtre || x.a.style === filtre);
  const sortie = [];
  let avant;
  for (const x of liste) {
    const titre = (portee === 'notion' ? PAGES[x.p] + ' · ' : '') + (x.a.titre || '');
    if (titre !== avant) sortie.push(el('h3', {}, titre));
    avant = titre;
    sortie.push(carte(x));
  }
  if (!liste.length) sortie.push(el('div', { class: 'vide' },
    el('p', {}, 'Sélectionne un passage du cours pour le surligner, l’entourer ou y attacher une note.'),
    el('ul', {}, ...['idee', 'citation', 'exemple', 'probleme'].map(s => el('li', { class: `filtre-${s}` }, el('span', { class: 'pastille' }), STYLES[s].nom))),
    el('p', {}, window.Compte.phrase('Tes notes'))));
  listeNotes.replaceChildren(...sortie);
}

/* ---------- Export ---------- */
const exporteur = el('dialog', { class: 'export', 'aria-labelledby': 'titre-export' },
  el('form', { method: 'dialog' },
    el('h2', { id: 'titre-export' }, 'Exporter ma version'),
    el('fieldset', {}, el('legend', {}, 'Que veux-tu garder ?'),
      el('label', {}, el('input', { type: 'radio', name: 'quoi', value: 'notes', checked: true }), el('span', {}, 'Seulement mes surlignages et mes notes', el('small', {}, 'Toute la notion : cours, auteurs et fiche'))),
      el('label', {}, el('input', { type: 'radio', name: 'quoi', value: 'page' }), el('span', {}, 'Cette page entière, avec mes annotations', el('small', {}, PAGES[page])))),
    el('div', { class: 'formats' },
      el('button', { type: 'button', class: 'bouton', onclick: () => sortir('papier') }, 'Imprimer ou PDF'),
      el('button', { type: 'button', class: 'bouton secondaire', onclick: () => sortir('md') }, 'Markdown'),
      el('button', { type: 'button', class: 'bouton secondaire', onclick: () => sortir('txt') }, 'Texte')),
    el('button', { class: 'annuler' }, 'Annuler')));
function ouvrirExport() { exporteur.showModal(); }

function sortir(format) {
  const quoi = exporteur.querySelector('[name=quoi]:checked').value, liste = tout();
  if (quoi === 'notes' && !liste.length) { exporteur.close(); dire('Tu n’as encore rien surligné ni noté dans cette notion.'); return; }
  exporteur.close();
  if (format === 'papier') return imprimer(quoi, liste);
  const texte = quoi === 'notes' ? resume(liste, format) : pageEnTexte(format);
  const lien = el('a', { href: URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' })), download: `${notion}-${quoi === 'notes' ? 'mes-notes' : page}.${format}` });
  document.body.append(lien); lien.click(); lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
  dire('Fichier téléchargé.');
}
const propre = t => t.replace(/\s+/g, ' ').trim();
function resume(liste, format) {
  const md = format === 'md', lignes = [md ? `# ${nomNotion} : mes notes` : `${nomNotion.toUpperCase()} : MES NOTES`, ''];
  let avant;
  for (const { a, p } of liste) {
    const titre = `${PAGES[p]} · ${a.titre}`;
    if (titre !== avant) lignes.push(md ? `## ${titre}` : titre.toUpperCase(), '');
    avant = titre;
    lignes.push(md ? `**${STYLES[a.style].nom}**\n> ${propre(a.texte)}` : `[${STYLES[a.style].nom}] ${propre(a.texte)}`);
    if (a.note.trim()) lignes.push(md ? `\nMa note : ${a.note.trim()}` : `    Ma note : ${a.note.trim()}`);
    lignes.push('');
  }
  return lignes.join('\n');
}
function pageEnTexte(format) {
  const md = format === 'md', sortie = [];
  const ligne = noeud => {
    if (noeud.nodeType === 3) return noeud.data.replace(/\s+/g, ' ');
    if (noeud.nodeType !== 1 || noeud.matches('button, svg')) return '';
    let t = [...noeud.childNodes].map(ligne).join('');
    if (noeud.matches('q')) t = `« ${t.trim()} »`;
    if (noeud.matches('.an')) {
      const a = notes.find(x => x.id === noeud.dataset.an), dernier = morceaux(a.id).at(-1) === noeud;
      t = md ? `==${t}==` : `[${t}]`;
      if (dernier) t += ` (${STYLES[a.style].nom.toLowerCase()}${a.note.trim() ? ' ; ma note : ' + a.note.trim() : ''})`;
    } else if (md && t.trim() && noeud.matches('strong, b')) t = `**${t.trim()}**${/\s$/.test(t) ? ' ' : ''}`;
    else if (md && t.trim() && noeud.matches('em, cite, i')) t = `*${t.trim()}*${/\s$/.test(t) ? ' ' : ''}`;
    return t;
  };
  const bloc = (e, retrait = '') => {
    if (e.matches('.imprimer, .versions, .etapes, .suite-chapitre, #videos, #sources')) return;
    const h = /^H([1-6])$/.exec(e.tagName);
    if (h) sortie.push('', md ? '#'.repeat(h[1]) + ' ' + propre(ligne(e)) : propre(ligne(e)).toUpperCase(), '');
    else if (e.matches('tr')) sortie.push('- ' + [...e.cells].map(c => propre(ligne(c))).filter(Boolean).join(' | '));
    else if (e.matches('li')) {
      const sous = [...e.children].filter(x => x.matches('ul, ol'));
      const texte = [...e.childNodes].filter(x => !sous.includes(x)).map(ligne).join('');
      sortie.push(`${retrait}${e.parentNode.matches('ol') ? [...e.parentNode.children].indexOf(e) + 1 + '.' : '-'} ${propre(texte)}`);
      sous.forEach(s => [...s.children].forEach(x => bloc(x, retrait + '   ')));
    }
    else if (e.matches('blockquote')) sortie.push('', ...[...e.children].map(x => (md ? '> ' : '    ') + propre(ligne(x))), '');
    else if (e.matches('p, dt, summary')) sortie.push(md && !e.matches('p') ? `**${propre(ligne(e))}**` : propre(ligne(e)), e.matches('p') ? '' : null);
    else if (e.children.length && [...e.children].some(x => x.matches('p, ul, ol, dl, section, article, h2, h3, h4, blockquote, table, thead, tbody, tr, li, dt, details, div, aside, header'))) [...e.children].forEach(x => bloc(x));
    else if (propre(e.textContent)) sortie.push(propre(ligne(e)), '');
  };
  bloc(main);
  return sortie.filter(x => x != null).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// Sur papier, les notes s'impriment sous le passage auquel elles se rapportent.
let feuille;
function notesSurPapier() {
  for (const a of feuille ? [] : notes.filter(x => x.note.trim())) {
    const bloc = morceaux(a.id).at(-1)?.closest(BLOCS);
    if (!bloc) continue;
    const n = el('span', { class: 'note-papier' }, 'Ma note : ' + a.note.trim());
    bloc.append(n);
  }
}
addEventListener('beforeprint', notesSurPapier);
addEventListener('afterprint', () => {
  document.querySelectorAll('.note-papier').forEach(n => n.remove());
  feuille?.remove(); feuille = null; document.body.classList.remove('imprime-notes');
});
function imprimer(quoi, liste) {
  if (quoi === 'notes') {
    feuille = el('article', { class: 'ma-version' }, el('h1', {}, `${nomNotion} : mes notes`));
    let avant;
    for (const { a, p } of liste) {
      const titre = `${PAGES[p]} · ${a.titre}`;
      if (titre !== avant) feuille.append(el('h2', {}, titre));
      avant = titre;
      feuille.append(el('div', { class: `billet carte-${a.style}` }, el('p', { class: 'type' }, STYLES[a.style].nom), el('p', { class: 'extrait' }, propre(a.texte)), a.note.trim() ? el('p', { class: 'ma-note' }, a.note.trim()) : null));
    }
    document.body.append(feuille); document.body.classList.add('imprime-notes');
  }
  setTimeout(() => print(), 50);
}

/* ---------- Mise en route ---------- */
document.body.append(plusNote, barre, panneau, dock, exporteur, annonce);
document.body.classList.add('avec-dock');
notes.forEach(dessiner);
appliquerSite(); compter();
const visee = () => { const a = location.hash.startsWith('#an-') && notes.find(x => '#an-' + x.id === location.hash); if (a) allerA(a); };
addEventListener('hashchange', visee); requestAnimationFrame(visee);
addEventListener('storage', e => { // même cours ouvert dans un autre onglet, ou sur un autre appareil (compte.js)
  if (e.key === cle(page)) {
    notes.forEach(a => morceaux(a.id).forEach(devoiler));
    const connues = new Map(notes.map(a => [a.id, a])); // on garde les mêmes objets : une note en cours d'écriture y reste attachée
    memoire[e.key] = null;
    notes = (lire(e.key) || []).map(n => Object.assign(connues.get(n.id) || {}, n));
    notes.forEach(dessiner);
  }
  if (!e.key?.startsWith(`notes:${notion}/`)) return;
  compter();
  if (!panneau.contains(document.activeElement)) lister();
  else listeNotes.querySelectorAll('[data-carte]').forEach(c => {
    const a = notes.find(x => x.id === c.dataset.carte), zone = c.querySelector('textarea');
    if (a && zone.value !== a.note) zone.value = a.note;
  });
});

window.Lecture = { main, dock, el, icone, lire, ecrire, dire, envelopper, devoiler, notion, page, BLOCS };
})();
