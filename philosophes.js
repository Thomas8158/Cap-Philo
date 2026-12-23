// La liste des philosophes : chercher un nom ou une œuvre, choisir une notion, une époque, la liste officielle.
// Les choix restent dans l'adresse : le bouton Retour et un lien partagé rendent la même liste.
(() => {
const id = x => document.getElementById(x);
const cartes = [...id('philosophes').children], combien = id('combien'), tous = combien.textContent;
const champs = { q: id('chercher'), notion: id('par-notion'), epoque: id('par-epoque'), officiels: id('officiels') };
const formulaire = champs.q.form;
const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();

function montrer() {
  const mots = simple(champs.q.value).split(' ').filter(Boolean), notion = champs.notion.value, epoque = champs.epoque.value;
  let n = 0;
  for (const c of cartes) {
    const d = c.dataset;
    c.hidden = !(mots.every(m => ` ${d.mots}`.includes(` ${m}`)) && (!notion || d.notions.split(' ').includes(notion)) && (!epoque || d.epoque === epoque) && (!champs.officiels.checked || 'programme' in d));
    n += !c.hidden;
  }
  const filtre = mots.length || notion || epoque || champs.officiels.checked;
  combien.textContent = !filtre ? tous : n > 1 ? `${n} auteurs` : n ? '1 auteur' : '';
  id('aucun').hidden = n > 0;
}
function retenir() {
  const p = new URLSearchParams();
  for (const [nom, c] of Object.entries(champs)) { const v = c.type === 'checkbox' ? c.checked && '1' : c.value.trim(); if (v) p.set(nom, v); }
  try { history.replaceState(null, '', p.size ? `?${p}` : location.pathname); } catch { /* page ouverte depuis un dossier */ }
}
function lire() {
  const p = new URLSearchParams(location.search);
  for (const [nom, c] of Object.entries(champs)) if (c.type === 'checkbox') c.checked = p.has(nom); else c.value = p.get(nom) || '';
  if (champs.notion.selectedIndex < 0) champs.notion.value = '';
  if (champs.epoque.selectedIndex < 0) champs.epoque.value = '';
}
formulaire.hidden = false;
formulaire.addEventListener('input', () => { montrer(); retenir(); });
formulaire.addEventListener('submit', e => { e.preventDefault(); champs.q.blur(); });
id('effacer').onclick = () => { formulaire.reset(); montrer(); retenir(); champs.q.focus(); };
addEventListener('popstate', () => { lire(); montrer(); });
lire(); montrer();
})();
