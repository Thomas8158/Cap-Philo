// Se repérer dans un cours : où j'en suis, quel chapitre, ce qu'il faut y retenir, et reprendre là où l'on s'est arrêté.
// La position est gardée dans jeux:<notion>/lecture, avec les scores, pour suivre l'élève d'un appareil à l'autre (compte.js).
(() => {
const { el, lire, notion, page } = window.Site;
const cadre = document.querySelector('.page-cours'), main = cadre.querySelector('main'), sommaire = cadre.querySelector('.sommaire');
const version = page.replace('.html', ''), estCours = version.startsWith('cours');
const CLE = `jeux:${notion}/lecture`, MOTS = window.MOTS || {};
const liens = [...sommaire.querySelectorAll('a')].map(a => ({ a, but: document.getElementById(a.hash.slice(1)), nom: a.textContent })).filter(x => x.but);
const chapitres = liens.filter(x => x.but.matches('.chapitre'));
const passages = [...main.querySelectorAll('[id^="p-"]')];
const memoire = {};
const suivi = () => lire(CLE) || memoire;
// Sans l'événement « sauvegarde » : la position part avec le reste, ou quand on quitte la page. Elle change trop souvent pour un envoi à chaque fois.
const garder = v => { Object.assign(memoire, v); try { localStorage.setItem(CLE, JSON.stringify({ ...suivi(), ...v })); } catch { /* navigation privée */ } };

/* ---------- La barre de lecture (téléphone, tablette) et l'avancement ---------- */
const titreIci = el('span', { class: 'ou' }, 'Sommaire'), part = el('span', { class: 'part' });
const ouvreSommaire = el('button', { type: 'button', class: 'ouvre-sommaire', 'aria-expanded': 'false' }, titreIci, part);
const barre = el('div', { class: 'fil' }, ouvreSommaire);
const jauge = el('div', { class: 'jauge-lecture', 'aria-hidden': 'true' }, el('span'));
barre.append(jauge);
cadre.before(barre);
const avancement = el('p', { class: 'avancement' });
if (estCours) sommaire.prepend(avancement);

const panneaux = [];
function panneau(bouton, cible, nom) {
  cible.id ||= nom; bouton.setAttribute('aria-controls', cible.id);
  const p = { ouvrir(oui) { if (oui) panneaux.forEach(x => x !== p && x.ouvrir(false)); cible.classList.toggle('ouvert', oui); bouton.setAttribute('aria-expanded', String(oui)); }, cible, bouton };
  bouton.onclick = () => p.ouvrir(!cible.classList.contains('ouvert'));
  panneaux.push(p);
  return p;
}
const plan = panneau(ouvreSommaire, sommaire, 'sommaire');
sommaire.addEventListener('click', e => { if (e.target.closest('a')) plan.ouvrir(false); });
document.addEventListener('pointerdown', e => panneaux.forEach(p => { if (p.cible.classList.contains('ouvert') && !p.cible.contains(e.target) && !p.bouton.contains(e.target)) p.ouvrir(false); }));
addEventListener('keydown', e => { if (e.key === 'Escape') panneaux.forEach(p => { if (p.cible.classList.contains('ouvert')) { p.ouvrir(false); p.bouton.focus(); } }); });

/* ---------- Les repères du chapitre : auteurs, mots à savoir, notions liées ---------- */
const reperes = el('aside', { class: 'reperes-ch', 'aria-label': 'Repères du chapitre' });
const famille = liens.filter(x => x.but.id.startsWith('avec-'));
let boutonsReperes = [];
if (estCours) {
  cadre.append(reperes);
  const b = el('button', { type: 'button', class: 'ouvre-reperes', 'aria-expanded': 'false' }, 'Repères');
  barre.insertBefore(b, jauge);
  const b2 = el('button', { type: 'button', class: 'ouvre-reperes', 'aria-expanded': 'false' }, 'Repères du chapitre');
  avancement.after(b2);
  boutonsReperes = [b, b2];
  const p = panneau(b, reperes, 'reperes');
  b2.setAttribute('aria-controls', reperes.id);
  b2.onclick = () => { p.ouvrir(!reperes.classList.contains('ouvert')); b2.setAttribute('aria-expanded', String(reperes.classList.contains('ouvert'))); };
  const contient = p.bouton.contains.bind(p.bouton); // les deux boutons ouvrent le même panneau
  p.bouton = { contains: n => contient(n) || b2.contains(n), focus: () => (b.offsetParent ? b : b2).focus() };
  reperes.addEventListener('click', e => { if (e.target.closest('a')) p.ouvrir(false); });
}
function montrerReperes(ch) {
  const auteurs = new Map([...(ch ? ch.but.querySelectorAll('a[href^="auteurs.html#"]') : [])].map(a => [a.hash, a.textContent.replace(/[’']s$/, '')]));
  const mots = ch ? MOTS[ch.but.id] || [] : [];
  // Dans un chapitre : les croisements qui s'appuient sur lui. Ailleurs : la famille de la notion.
  const liees = ch && MOTS.liens?.[ch.but.id] || famille.map(x => [x.nom, x.a.hash]);
  reperes.replaceChildren(
    el('h2', {}, ch ? `Chapitre ${chapitres.indexOf(ch) + 1}` : 'Repères'),
    ...(auteurs.size ? [el('h3', {}, 'Auteurs'), el('ul', { class: 'pastilles' }, ...[...auteurs].map(([h, nom]) => el('li', {}, el('a', { href: `auteurs.html${h}` }, nom))))] : []),
    ...(mots.length ? [el('h3', {}, 'À savoir définir'), ...mots.map(([mot, sens, lien]) => el('details', {}, el('summary', {}, mot), el('p', {}, sens, ...(lien ? [' ', el('a', { href: lien }, 'En savoir plus')] : []))))] : []),
    ...(liees.length ? [el('h3', {}, 'Notions liées'), el('ul', { class: 'pastilles' }, ...liees.map(([nom, href, question]) => el('li', {}, el('a', { href, title: question }, nom))))] : []));
}

/* ---------- D'un chapitre au suivant ----------
   Le texte de ces liens est écrit par la feuille de style : le cours garde exactement son texte, et les notes leur place. */
if (estCours) chapitres.forEach((c, i) => {
  const avant = chapitres[i - 1], apres = chapitres[i + 1] || liens.find(x => x.but.id === 'famille');
  const lien = (x, classe, mot) => el('a', { href: x.a.hash, class: classe, 'aria-label': `${mot} : ${x.nom}`, 'data-mot': mot, 'data-titre': x.nom });
  c.but.after(el('nav', { class: 'suite-chapitre', 'aria-label': `Après le chapitre ${i + 1}` },
    ...(avant ? [lien(avant, 'avant', 'Chapitre précédent')] : []),
    ...(apres ? [lien(apres, 'apres', chapitres[i + 1] ? 'Chapitre suivant' : 'La suite')] : [])));
});

/* ---------- D'une fiche d'auteur à sa page du répertoire ---------- */
const MEME_AUTEUR = { boetie: 'laboetie' };
main.querySelectorAll('article.auteur').forEach(a => a.append(el('p', { class: 'vers-repertoire' }, el('a', { href: `../philosophes/${MEME_AUTEUR[a.id] || a.id}.html` }, 'Ses autres thèses, ses œuvres et ses dialogues'))));

/* ---------- Suivre la lecture ---------- */
const haut = x => x.getBoundingClientRect().top;
function dernierAuDessus(liste, y, el_ = x => x) { // recherche par moitiés : la page compte plusieurs centaines de passages
  let a = 0, b = liste.length;
  while (a < b) { const m = (a + b) >> 1; haut(el_(liste[m])) <= y ? a = m + 1 : b = m; }
  return liste[a - 1];
}
const fin = document.getElementById('plans') || document.getElementById('sources');
function avance() {
  const debut = haut(main), bout = fin ? haut(fin) : main.getBoundingClientRect().bottom;
  return Math.max(0, Math.min(1, (innerHeight * .6 - debut - innerHeight * .5) / (bout - debut - innerHeight * .5)));
}
let ici, ouvertA = Date.now(), ancien = estCours ? suivi()[version] : null, minuteur;
const lus = () => { const s = suivi(); return chapitres.filter(c => s[`${version}/${c.but.id}`]); };
function cocher() { const l = lus(); chapitres.forEach(c => c.a.classList.toggle('lu', l.includes(c))); return l.length; }
function situer() {
  const x = dernierAuDessus(liens, innerHeight * .35, y => y.but) || null, p = avance(), pc = Math.round(p * 100);
  jauge.firstChild.style.width = `${pc}%`;
  if (estCours) part.textContent = `${pc} %`;
  if (x !== ici) {
    ici = x;
    liens.forEach(y => y === x ? y.a.setAttribute('aria-current', 'location') : y.a.removeAttribute('aria-current'));
    titreIci.textContent = x ? x.nom : 'Sommaire';
    if (x && sommaire.scrollHeight > sommaire.clientHeight && !sommaire.matches(':hover')) sommaire.scrollTo({ top: x.a.offsetTop - sommaire.clientHeight / 2 });
    if (estCours) {
      const ch = chapitres.includes(x) ? x : null, rang = chapitres.indexOf(x) + 1;
      montrerReperes(ch);
      boutonsReperes.forEach(b => { b.hidden = !ch && !famille.length; });
      avancement.dataset.ch = rang ? `Chapitre ${rang} sur ${chapitres.length} · ` : '';
    }
  }
  if (estCours) avancement.textContent = `${avancement.dataset.ch || ''}${pc} %`;
  clearTimeout(minuteur);
  minuteur = setTimeout(retenir, 800);
}
function retenir() {
  if (!estCours || scrollY < 400) return;
  const p = Math.round(avance() * 1000) / 1000;
  // Un simple coup d'œil au début du cours ne doit pas faire perdre la place où l'on s'était arrêté.
  if (Date.now() - ouvertA < (ancien && ancien.part > p ? 25000 : 3000)) { minuteur = setTimeout(retenir, 3000); return; }
  const passage = dernierAuDessus(passages, innerHeight * .35);
  if (!passage) return;
  const ch = passage.closest('.chapitre');
  garder({ [version]: { ou: passage.id, ch: ch ? ch.id : '', part: p, le: Date.now() } });
  retirerReprise();
}

// Un chapitre est « lu » quand on est arrivé au bout en y passant un vrai moment, pas en le traversant.
const temps = new Map();
if (estCours) setInterval(() => {
  if (document.hidden || !chapitres.includes(ici)) return;
  temps.set(ici, (temps.get(ici) || 0) + 1);
  const mots = ici.mots ??= ici.but.textContent.split(/\s+/).length;
  if (temps.get(ici) >= Math.min(90, mots / 12) && ici.but.getBoundingClientRect().bottom < innerHeight * 1.3 && !suivi()[`${version}/${ici.but.id}`]) {
    garder({ [`${version}/${ici.but.id}`]: 1 }); cocher();
  }
}, 1000);

/* ---------- Reprendre ---------- */
let reprise;
function retirerReprise() { reprise?.remove(); reprise = null; }
if (estCours && ancien && ancien.part > .03 && ancien.part < .97 && !location.hash && document.getElementById(ancien.ou)) {
  const c = chapitres.find(x => x.but.id === ancien.ch);
  const aller = el('a', { href: `#${ancien.ou}`, class: 'bouton' }, 'Reprendre ici'), non = el('button', { type: 'button', 'aria-label': 'Fermer' }, '×');
  aller.addEventListener('click', () => setTimeout(retirerReprise));
  non.onclick = retirerReprise;
  reprise = el('div', { class: 'reprise', role: 'region', 'aria-label': 'Reprendre la lecture' }, el('p', {}, `Tu en étais à ${Math.round(ancien.part * 100)} % du cours${c ? `, au chapitre ${c.nom}` : ''}`), aller, non);
  barre.before(reprise);
}

document.body.classList.add('avec-lecture');
let prevu = false;
const suivre = () => { if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; situer(); }); } };
addEventListener('scroll', suivre, { passive: true });
addEventListener('resize', suivre);
addEventListener('pagehide', () => { clearTimeout(minuteur); retenir(); });
addEventListener('storage', e => { if (e.key === CLE) cocher(); });
cocher(); situer();
})();
