// La carte des notions : en choisir une éclaire ses liens et ne garde que ses croisements dans la liste.
(() => {
const { NOTIONS, el } = window.Site;
const carte = document.getElementById('carte-notions'), liste = document.getElementById('croisements');
const titre = document.getElementById('titre-liste'), tous = titre.textContent, choix = document.getElementById('choix-notion');
const relies = [...carte.querySelectorAll('.trait'), ...liste.children];
const noeuds = [...carte.querySelectorAll('.noeud')];
choix.parentElement.hidden = false;

function montrer() {
  const n = NOTIONS[location.hash.slice(1)] ? location.hash.slice(1) : '';
  const voisines = new Set([n]);
  relies.forEach(x => {
    const paire = x.dataset.de.split(' '), garde = !n || paire.includes(n);
    if (garde) paire.forEach(p => voisines.add(p));
    if (x.closest('#croisements')) x.hidden = !garde; else x.classList.toggle('efface', !garde);
  });
  noeuds.forEach(x => {
    x.classList.toggle('efface', !!n && !voisines.has(x.dataset.notion));
    x.dataset.notion === n ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current');
    x.setAttribute('href', x.dataset.notion === n ? '#toutes' : `#${x.dataset.notion}`); // un second clic rend toute la carte
  });
  carte.classList.toggle('choisie', !!n);
  choix.value = n;
  const nom = n && NOTIONS[n][0].toLowerCase() + NOTIONS[n].slice(1);
  titre.textContent = n ? `${[...liste.children].filter(x => !x.hidden).length} croisements avec ${nom}` : tous;
}
// Sur un écran étroit la liste est sous la carte : on y descend, sinon rien ne semble se passer.
carte.addEventListener('click', e => {
  const x = e.target.closest('.noeud');
  if (x && titre.getBoundingClientRect().top > innerHeight * .8 && x.getAttribute('href') !== '#toutes') setTimeout(() => titre.scrollIntoView({ block: 'start' }));
});
choix.onchange = () => { location.hash = choix.value || 'toutes'; };
addEventListener('hashchange', montrer);
montrer();
})();
