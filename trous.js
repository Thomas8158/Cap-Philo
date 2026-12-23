// Mode à trous : cache les mots-clés, les auteurs, les fins de citation ou les définitions.
(() => {
const { main, dock, el, icone, lire, ecrire, envelopper, devoiler } = window.Lecture;
const AUTEURS = 'Platon|Aristote|Socrate|Kant|Rousseau|Pascal|Nietzsche|Descartes|Hume|Spinoza|Freud|Sartre|Hegel|Bergson|Mill|Marx|Locke|Arendt|Weber|Leibniz|Hobbes|Épictète|Voltaire|Jonas|Épicure|Durkheim|Ricœur|Rawls|Rabelais|Nozick|Montesquieu|Merleau-Ponty|Lévi-Strauss|La Boétie|Heidegger|Camus|Bourdieu|Bacon|Augustin|Alain|Wittgenstein|James|Dilthey|Tocqueville|Thoreau|Kuhn|Kierkegaard|Sénèque|Sophocle|Smith|Weil|Simondon|Schopenhauer|Saussure|Saint-Exupéry|Proust|Protagoras|Popper|Orwell|Montaigne|Feuerbach|Lucrèce|Levinas|Leroi-Gourhan|Leopold|Laplace|Lafargue|Lacan|Klee|Jung|Huxley|Husserl|Adorno|Horkheimer|Poincaré|Gorz|Gautier|Bachelard|Galilée|Foucault|Eschyle|Ellul|Duchamp|Descola|Darwin|Danto|Comte|Claude Bernard|Clastres|Benveniste|Bentham|Benjamin|Constant|Beccaria|Beauvoir|Baudelaire|Austin|Anselme|Anders|Thrasymaque|Glaucon';
const nomAuteur = new RegExp(`(?<![\\p{L}-])(?:${AUTEURS})(?![\\p{L}-])`, 'gu');
const HORS = 'header, nav, h1, h2, #mode-emploi, #videos, #sources, #redaction, .etapes, .versions, .oeuvre, .legende';
const ETIQUETTES = /^(La réponse|À savoir|Définition|Problème|Réponse|À retenir|Ce qui est surligné|texte|résumé|reconstruction)/i;
const CHOIX = { mots: 'Mots-clés', auteurs: 'Auteurs', citations: 'Fins de citation', definitions: 'Définitions' };
const reglage = lire('trous') || { mots: true, auteurs: true, citations: true, definitions: false };
let actif = false, numero = 0;

// Dans une phrase longue, on ne cache que la fin : le début sert d'indice.
function fin(texte, part) {
  const mots = [...texte.matchAll(/\S+/g)];
  return mots.length < 5 ? 0 : mots[Math.ceil(mots.length * part)].index;
}
function cacher(noeud, debut, bout) {
  const n = ++numero;
  const pieces = envelopper(noeud, debut, bout, () => el('span', { class: 'trou', 'data-trou': n }));
  if (pieces.some(p => p.parentElement.closest('.trou') || p.querySelector('.trou'))) { pieces.forEach(devoiler); return; }
  pieces.forEach((p, i) => { if (!i) { p.tabIndex = 0; p.setAttribute('role', 'button'); } });
  etat(n, 'cache');
}
function etat(n, valeur) {
  document.querySelectorAll(`[data-trou="${n}"]`).forEach((p, i) => {
    p.dataset.etat = valeur;
    if (!i) p.setAttribute('aria-label', valeur === 'cache' ? 'Passage caché, appuie pour le découvrir' : `${p.textContent} (${valeur === 'su' ? 'trouvé' : 'à revoir'})`);
    else p.toggleAttribute('aria-hidden', valeur === 'cache');
  });
}
const cibles = selecteur => [...main.querySelectorAll(selecteur)].filter(e => !e.closest(HORS));

function poser() {
  retirer();
  if (reglage.definitions) cibles('.definition, .paires li, .distinctions dd').forEach(e => {
    const terme = e.querySelector(':scope > strong'), t = e.textContent;
    cacher(e, terme && !e.matches('dd') ? t.indexOf(terme.textContent) + terme.textContent.length : 0, t.length);
  });
  if (reglage.citations) cibles('blockquote q, .incontournables td:nth-child(3)').forEach(e => { const t = e.textContent.replace(/\s*»\s*$/, ''); cacher(e, fin(t, .5), t.length); });
  if (reglage.mots) cibles('mark, strong, td b').forEach(e => {
    const t = e.textContent;
    if (/[:?]\s*$/.test(t) || ETIQUETTES.test(t) || e.closest('mark') !== e && e.closest('mark, summary') || e.closest('li, td') && !e.previousSibling?.textContent.trim() && e.matches('strong') || t.length < 3) return;
    cacher(e, t.split(/\s+/).length > 7 ? fin(t, .6) : 0, t.replace(/[.,;]\s*$/, '').length);
  });
  if (reglage.auteurs) cibles('p, li, td, th, footer').filter(e => !e.querySelector('p, li')).forEach(e => { for (const m of e.textContent.matchAll(nomAuteur)) cacher(e, m.index, m.index + m[0].length); });
  compter();
}
function retirer() { main.querySelectorAll('.trou').forEach(devoiler); numero = 0; }

const bilan = el('p', { class: 'bilan-trous', role: 'status' });
const recacher = el('button', { type: 'button', onclick: () => remettre('rate') }, 'Recacher les « à revoir »');
const regie = el('section', { class: 'regie', 'aria-label': 'Réglages du mode à trous', hidden: true },
  el('p', { class: 'consigne' }, 'Retrouve le mot de mémoire, puis clique dessus. Reclique si tu t’étais trompé.'),
  el('details', {}, el('summary', {}, 'Choisir ce qui est caché'), el('div', { class: 'cases' }, ...Object.entries(CHOIX).map(([k, nom]) => el('label', {}, el('input', { type: 'checkbox', checked: reglage[k], onchange: e => { reglage[k] = e.target.checked; ecrire('trous', reglage); poser(); } }), nom)))),
  bilan,
  el('div', { class: 'gestes' }, recacher,
    el('button', { type: 'button', onclick: () => remettre() }, 'Tout recacher'),
    el('button', { type: 'button', onclick: () => { [...premiers()].forEach(p => p.dataset.etat === 'cache' && etat(p.dataset.trou, 'su')); compter(); } }, 'Tout montrer')));
const premiers = () => main.querySelectorAll('.trou[role]');
function remettre(seulement) { [...premiers()].forEach(p => { if (!seulement || p.dataset.etat === seulement) etat(p.dataset.trou, 'cache'); }); compter(); }
function compter() {
  const c = { cache: 0, su: 0, rate: 0 };
  premiers().forEach(p => c[p.dataset.etat]++);
  bilan.textContent = c.su + c.rate + c.cache ? `${c.su} trouvé${c.su > 1 ? 's' : ''}, ${c.rate} à revoir, ${c.cache} encore caché${c.cache > 1 ? 's' : ''}` : 'Rien à cacher avec ces réglages : coche une autre case.';
  recacher.disabled = !c.rate;
}
const SUITE = { cache: 'su', su: 'rate', rate: 'cache' };
function toucher(e) {
  const t = e.target.closest?.('.trou');
  if (!t || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
  if (e.type === 'click' && !getSelection().isCollapsed) return;
  e.preventDefault();
  etat(t.dataset.trou, SUITE[t.dataset.etat]); compter();
}
main.addEventListener('click', toucher);
main.addEventListener('keydown', toucher);

const bouton = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => {
  // On garde sous les yeux le paragraphe lu : cacher des mots ne doit pas faire sauter la page.
  actif = !actif;
  bouton.setAttribute('aria-pressed', actif); regie.hidden = !actif;
  document.body.classList.toggle('en-trous', actif);
  if (actif) poser(); else retirer();
} }, icone('M3 7h5M12 7h9M3 12h9M16 12h5M3 17h4M11 17h10'), 'À trous');
dock.append(bouton);
let regies = document.querySelector('.regies');
if (!regies) document.body.append(regies = el('div', { class: 'regies' }));
regies.append(regie);
})();
