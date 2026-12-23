const carte = document.querySelector('.mentale'), svg = carte.querySelector('.liens');
const centre = carte.querySelector('h1'), cases = [...carte.querySelectorAll('details')];
const branches = [...carte.querySelectorAll('section.branche')];

// On part d'une carte courte : chaque branche s'ouvre au clic, puis chaque case.
const plier = (b, fermer) => { b.classList.toggle('fermee', fermer); b.querySelector('h2 button').setAttribute('aria-expanded', !fermer); };
branches.forEach(b => {
  const titre = b.querySelector('h2'), bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.append(...titre.childNodes);
  const nombre = document.createElement('small');
  nombre.textContent = b.querySelectorAll('details').length;
  bouton.append(nombre);
  titre.append(bouton);
  bouton.onclick = () => {
    plier(b, !b.classList.contains('fermee'));
    majTout(); tracer();
  };
  plier(b, true);
});

// Les traits suivent la position réelle des cases : on les redessine dès que la carte change de taille.
function tracer() {
  if (matchMedia('print').matches) return; // déjà tracés par beforeprint, avant la réduction à l'échelle du papier
  const o = carte.getBoundingClientRect();
  const trait = (a, b, gauche, epais) => {
    const A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
    const x1 = (gauche ? A.left : A.right) - o.left, y1 = A.top + A.height / 2 - o.top;
    const x2 = (gauche ? B.right : B.left) - o.left, y2 = B.top + B.height / 2 - o.top, m = (x1 + x2) / 2;
    return `<path stroke-width="${epais}" d="M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}"/>`;
  };
  svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`); svg.setAttribute('preserveAspectRatio', 'none'); // sur le papier, les traits s'étirent avec les cases
  svg.innerHTML = branches.map(b => {
    const gauche = !!b.closest('.gauche'), titre = b.querySelector('h2');
    const feuilles = (b.classList.contains('fermee') ? [] : [...b.querySelectorAll('summary')]).map(f => trait(titre, f, gauche, 2)).join('');
    return `<g class="${b.classList[1]}">${trait(centre, titre, gauche, 4)}${feuilles}</g>`;
  }).join('');
}
new ResizeObserver(tracer).observe(carte);
carte.addEventListener('toggle', tracer, true);

const tout = document.getElementById('tout');
const ouverte = () => branches.every(b => !b.classList.contains('fermee')) && cases.every(d => d.open);
function majTout() { tout.textContent = ouverte() ? 'Tout fermer' : 'Tout ouvrir'; }
tout.onclick = () => {
  const ouvrir = !ouverte();
  branches.forEach(b => plier(b, !ouvrir)); cases.forEach(d => d.open = ouvrir);
  majTout(); tracer();
};
carte.addEventListener('toggle', majTout, true);

// Sur papier, on ne peut pas cliquer : tout est ouvert pendant l'impression.
let avant;
addEventListener('beforeprint', () => {
  avant = [branches.map(b => b.classList.contains('fermee')), cases.map(d => d.open)];
  branches.forEach(b => plier(b, false)); cases.forEach(d => d.open = true); carte.classList.add('large'); tracer();
});
addEventListener('afterprint', () => {
  carte.classList.remove('large');
  branches.forEach((b, i) => plier(b, avant[0][i])); cases.forEach((d, i) => d.open = avant[1][i]); tracer();
});
