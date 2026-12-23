// Les gestes communs aux exercices : croiser-exercices.js, atelier-explication.js et atelier-dissertation.js.
(() => {
const { el } = window.Site;

const bouton = (texte, onclick, classe = 'bouton', plus = {}) => el('button', { type: 'button', class: classe, onclick, ...plus }, texte);
const melanger = t => { const r = [...t]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const minuscule = s => s[0].toLowerCase() + s.slice(1);
const enumerer = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
const retour = (ok, titre, ...suite) => el('div', { class: `retour ${ok ? 'juste' : 'faux'}`, role: 'status' }, el('strong', {}, titre), ...suite);
const voirAvant = n => { const r = n.getBoundingClientRect(); if (r.height > innerHeight - 160) n.scrollIntoView({ block: 'start' }); else if (r.bottom > innerHeight) n.scrollIntoView({ block: 'nearest' }); };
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

/* Garder ce que l'élève fait : dans le navigateur, puis dans son compte s'il en a un. Une valeur vide efface. */
const memoire = {};
function garder(cle, valeur) {
  const vide = valeur == null || valeur === '';
  if (vide) delete memoire[cle]; else memoire[cle] = valeur;
  try { vide ? localStorage.removeItem(cle) : localStorage.setItem(cle, JSON.stringify(valeur)); document.dispatchEvent(new Event('sauvegarde')); } catch { /* navigation privée */ }
}
const relire = cle => window.Site.lire(cle) ?? memoire[cle];

const compter = texte => (texte.match(/[\p{L}\p{N}]+/gu) || []).length;
/* Une zone de texte qui s'enregistre toute seule et compte les mots. */
function ecrire(titre, valeur, noter, { rows = 5, aide = '', repere = '' } = {}) {
  const compte = el('span', { class: 'compte' });
  const zone = el('textarea', { rows, placeholder: repere, oninput: () => { noter(zone.value); montrer(); } });
  const montrer = () => { const n = compter(zone.value); compte.textContent = n ? `${n} mot${n > 1 ? 's' : ''}` : ''; };
  zone.value = valeur || ''; montrer();
  return el('label', { class: 'champ' }, el('strong', {}, titre), aide ? el('span', { class: 'aide' }, aide) : null, zone, compte);
}
/* « Copier » : le texte part dans le presse-papiers, même quand la page est ouverte depuis un fichier. */
function copier(mot, texte) {
  return bouton(mot, async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(texte()); } catch {
      const t = el('textarea', { class: 'hors-vue' }); t.value = texte(); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); b.focus();
    }
    b.textContent = 'Copié'; setTimeout(() => { b.textContent = mot; }, 1500);
  }, 'bouton secondaire');
}
/* Les étapes d'un atelier : [[nom, fait ?]…]. On circule librement de l'une à l'autre. */
const etapes = (liste, ici, aller) => el('ol', { class: 'etapes-atelier' }, liste.map(([nom, fait], i) => el('li', {},
  el('button', { type: 'button', 'aria-current': i === ici ? 'step' : null, class: fait ? 'fait' : null, onclick: () => aller(i) }, el('span', {}, nom), fait ? el('small', { class: 'hors-vue' }, ' (fait)') : null))));

window.Exercices = { bouton, melanger, minuscule, enumerer, retour, voirAvant, choisir, cocher, garder, relire, compter, ecrire, copier, etapes };
})();
