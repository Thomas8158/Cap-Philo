// Présent sur toutes les pages : la liste des notions, le menu pour passer de l'une à l'autre et l'accès à la recherche.
(() => {
const RACINE = document.currentScript.src.replace(/site\.js.*$/, '');
const NOTIONS = { art: 'L’art', bonheur: 'Le bonheur', conscience: 'La conscience', devoir: 'Le devoir', etat: 'L’État', inconscient: 'L’inconscient', justice: 'La justice', langage: 'Le langage', liberte: 'La liberté', nature: 'La nature', raison: 'La raison', religion: 'La religion', science: 'La science', technique: 'La technique', temps: 'Le temps', travail: 'Le travail', verite: 'La vérité' };
const [, dossier, page] = decodeURI(location.pathname).match(/([^/]*)\/([^/]*)$/) || [];
const notion = NOTIONS[dossier] ? dossier : null;
// Une œuvre étudiée a son dossier (machiavel/cours.html), mais ses notes et sa lecture sont gardées avec une notion :
// notes:etat/machiavel, jeux:etat/lecture. Les comptes les acceptent donc sans changer les règles de Firebase.
// La page le dit elle-même : <body data-garde="etat/machiavel">, lu aussi par compte.js.
const OEUVRES = { machiavel: { nom: 'Machiavel, Le Prince', notion: 'etat' } };
const garde = document.body.dataset.garde?.split('/') || [notion, (page || '').replace('.html', '')];
const adresse = (n, p) => `${RACINE}${OEUVRES[p] ? `${p}/cours` : `${n}/${p}`}.html`;

const el = (balise, attributs = {}, ...enfants) => {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...enfants.flat(Infinity).filter(x => x != null && x !== false));
  return e;
};
const lire = cle => { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } };

/* ---------- Sur téléphone et tablette, le sommaire d'une page longue se range derrière une barre ----------
   lecture.js y ajoute l'avancement et les repères ; les pages de méthode s'en servent telle quelle. */
function barreSommaire(cadre) {
  const sommaire = cadre.querySelector('.sommaire'), panneaux = [];
  const titreIci = el('span', { class: 'ou' }, 'Sommaire'), part = el('span', { class: 'part' });
  const ouvreSommaire = el('button', { type: 'button', class: 'ouvre-sommaire', 'aria-expanded': 'false' }, titreIci, part);
  const jauge = el('div', { class: 'jauge-lecture', 'aria-hidden': 'true' }, el('span')), barre = el('div', { class: 'fil' }, ouvreSommaire, jauge);
  cadre.before(barre);
  function panneau(bouton, cible, nom) {
    cible.id ||= nom; bouton.setAttribute('aria-controls', cible.id);
    const p = { ouvrir(oui) { if (oui) { panneaux.forEach(x => x !== p && x.ouvrir(false)); cadre.style.setProperty('--sous-barre', `${Math.max(0, barre.getBoundingClientRect().bottom)}px`); } cible.classList.toggle('ouvert', oui); bouton.setAttribute('aria-expanded', String(oui)); }, cible, bouton };
    bouton.onclick = () => p.ouvrir(!cible.classList.contains('ouvert'));
    panneaux.push(p);
    return p;
  }
  const plan = panneau(ouvreSommaire, sommaire, 'sommaire');
  sommaire.addEventListener('click', e => { if (e.target.closest('a')) plan.ouvrir(false); });
  document.addEventListener('pointerdown', e => panneaux.forEach(p => { if (p.cible.classList.contains('ouvert') && !p.cible.contains(e.target) && !p.bouton.contains(e.target)) p.ouvrir(false); }));
  addEventListener('keydown', e => { if (e.key === 'Escape') panneaux.forEach(p => { if (p.cible.classList.contains('ouvert')) { p.ouvrir(false); p.bouton.focus(); } }); });
  document.body.classList.add('avec-lecture');
  return { barre, titreIci, part, jauge, panneau };
}

window.Site = { RACINE, NOTIONS, OEUVRES, notion, page, garde, adresse, el, lire, barreSommaire };

/* ---------- Un lien vers un passage ouvre ce qui le cache ---------- */
function montrerCible() {
  const cible = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!cible) return;
  let cache = false;
  for (let d = cible.closest('details:not([open])'); d; d = d.parentElement.closest('details:not([open])')) { d.open = true; cache = true; }
  if (cache) cible.scrollIntoView();
}
addEventListener('hashchange', montrerCible);
montrerCible();

/* ---------- Au clavier : aller droit au texte, et faire défiler un tableau trop large ---------- */
const contenu = document.querySelector('main');
if (contenu) {
  contenu.id ||= 'contenu'; contenu.tabIndex = -1; contenu.style.outline = 'none';
  document.body.prepend(el('a', { class: 'vers-contenu', href: `#${contenu.id}`, onclick: e => { e.preventDefault(); contenu.focus(); } }, 'Aller au contenu'));
}
const larges = [...document.querySelectorAll('.defile')];
const mesurer = () => larges.forEach(d => { d.scrollWidth > d.clientWidth + 1 ? d.setAttribute('tabindex', '0') : d.removeAttribute('tabindex'); });
if (larges.length) { mesurer(); addEventListener('resize', mesurer); }
if (!garde[0] && document.querySelector('.page-cours > .sommaire')) barreSommaire(document.querySelector('.page-cours'));

/* ---------- En haut des pages ---------- */
const entete = document.querySelector('.entete');
if (!entete) return;
const theme = document.getElementById('theme');
theme.setAttribute('aria-label', 'Mode sombre'); // le mot disparaît sur téléphone, pas le bouton

// Depuis une fiche, on passe à la fiche d'une autre notion, pas à son cours.
const suite = notion ? page || 'cours.html' : 'cours.html';
const menu = el('div', { class: 'menu-notions', id: 'menu-notions', hidden: true },
  el('p', {}, notion ? 'Passer à une autre notion' : 'Les 17 notions'),
  el('ul', {}, ...Object.entries(NOTIONS).map(([id, nom]) => el('li', {}, el('a', { href: `${RACINE}${id}/${suite}`, 'aria-current': id === notion ? 'true' : null }, nom)))),
  el('p', { class: 'aussi' }, el('a', { href: `${RACINE}index.html` }, 'Accueil'), el('a', { href: `${RACINE}reviser.html` }, 'Réviser'), el('a', { href: `${RACINE}mon-espace.html` }, 'Mon espace'), el('a', { href: `${RACINE}bac.html` }, 'Réussir l’épreuve'), el('a', { href: `${RACINE}machiavel/cours.html` }, 'Étudier Le Prince'), el('a', { href: `${RACINE}croiser.html` }, 'Croiser les notions'), el('a', { href: `${RACINE}philosophes.html` }, 'Les philosophes'), el('a', { href: `${RACINE}recherche.html` }, 'Rechercher dans le site')));
const ouvreur = el('button', { type: 'button', class: 'ouvre-notions', 'aria-expanded': 'false', 'aria-controls': 'menu-notions' }, notion ? NOTIONS[notion] : 'Notions');
const basculer = oui => { menu.hidden = !oui; ouvreur.setAttribute('aria-expanded', String(oui)); entete.classList.toggle('ouverte', oui); };
ouvreur.onclick = () => basculer(menu.hidden);
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !ouvreur.contains(e.target)) basculer(false); });
entete.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); basculer(false); ouvreur.focus(); } });
entete.addEventListener('focusout', e => { if (e.relatedTarget && !entete.contains(e.relatedTarget)) basculer(false); });

const loupe = el('a', { class: 'lien-recherche', href: `${RACINE}recherche.html` });
loupe.innerHTML = '<svg class="ico" viewBox="0 0 48 48" aria-hidden="true"><circle cx="21" cy="21" r="13"/><path d="m31 31 11 11"/></svg><span>Rechercher</span>';
entete.querySelector('.retour').after(ouvreur);
entete.append(menu);
if (page !== 'recherche.html') (entete.querySelector('.lien-compte') || theme).before(loupe);
})();
