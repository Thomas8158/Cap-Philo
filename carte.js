const carte = document.querySelector('.mentale'), svg = carte.querySelector('.liens');
const centre = carte.querySelector('h1'), cases = [...carte.querySelectorAll('details')];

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
  svg.innerHTML = [...carte.querySelectorAll('section.branche')].map(b => {
    const gauche = !!b.closest('.gauche'), titre = b.querySelector('h2');
    const feuilles = [...b.querySelectorAll('summary')].map(f => trait(titre, f, gauche, 2)).join('');
    return `<g class="${b.classList[1]}">${trait(centre, titre, gauche, 4)}${feuilles}</g>`;
  }).join('');
}
new ResizeObserver(tracer).observe(carte);
carte.addEventListener('toggle', tracer, true);

const tout = document.getElementById('tout');
const majTout = () => tout.textContent = cases.every(d => d.open) ? 'Tout fermer' : 'Tout ouvrir';
tout.onclick = () => { const ouvrir = !cases.every(d => d.open); cases.forEach(d => d.open = ouvrir); };
carte.addEventListener('toggle', majTout, true);

// Sur papier, on ne peut pas cliquer : tout est ouvert pendant l'impression.
let avant;
addEventListener('beforeprint', () => { avant = cases.map(d => d.open); cases.forEach(d => d.open = true); carte.classList.add('large'); tracer(); });
addEventListener('afterprint', () => { carte.classList.remove('large'); cases.forEach((d, i) => d.open = avant[i]); });
