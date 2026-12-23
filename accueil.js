// Accueil : reprendre un cours commencé, et ouvrir les outils sur la notion choisie.
(() => {
const { NOTIONS, OEUVRES, adresse, el, lire } = window.Site;

/* ---------- Le menu, replié sur téléphone et tablette ---------- */
const barre = document.querySelector('.barre'), menu = barre.querySelector('.ouvre-menu');
const plier = oui => { barre.classList.toggle('ouverte', oui); menu.setAttribute('aria-expanded', String(oui)); };
menu.onclick = () => plier(!barre.classList.contains('ouverte'));
barre.addEventListener('click', e => { if (e.target.closest('nav a')) plier(false); });
barre.addEventListener('keydown', e => { if (e.key === 'Escape' && barre.classList.contains('ouverte')) { plier(false); menu.focus(); } });

/* ---------- Reprendre ma lecture ---------- */
const VERSIONS = { cours: 'Cours complet', 'cours-allege': 'Cours allégé' };
function reprendre() {
  const lectures = [...Object.entries(NOTIONS).flatMap(([id, nom]) => Object.entries(VERSIONS).map(([v, version]) => ({ id, nom, v, version }))),
    ...Object.entries(OEUVRES).map(([v, o]) => ({ id: o.notion, nom: o.nom, v, version: 'Œuvre' }))];
  const commences = lectures.map(x => ({ ...x, ...(lire(`jeux:${x.id}/lecture`) || {})[x.v] }))
    .filter(x => x.ou && x.part > .01 && x.part < .97).sort((a, b) => b.le - a.le).slice(0, 3);
  const zone = document.getElementById('reprendre');
  zone.hidden = !commences.length;
  zone.querySelector('ul').replaceChildren(...commences.map(x => el('li', {}, el('a', { href: `${adresse(x.id, x.v)}#${x.ou}` },
    el('strong', {}, x.nom), el('span', {}, `${x.version}${x.ch ? `, chapitre ${x.ch.slice(2)}` : ''} · ${Math.round(x.part * 100)} %`), el('i', { style: `--part: ${x.part * 100}%` })))));
}
reprendre();

/* ---------- Les cartes à revoir aujourd'hui ---------- */
function cartesDuJour() {
  const dues = Object.keys(NOTIONS).reduce((s, n) => s + window.Memoire.aRevoir(n).length, 0), ligne = document.getElementById('cartes-du-jour');
  ligne.dataset.repos ??= ligne.textContent;
  ligne.textContent = dues ? `${dues} carte${dues > 1 ? 's' : ''} à revoir aujourd’hui.` : ligne.dataset.repos;
}
cartesDuJour();
document.addEventListener('compte', cartesDuJour);
addEventListener('pageshow', e => e.persisted && cartesDuJour());
addEventListener('storage', e => { if (/^jeux:.*\/lecture$/.test(e.key || '')) reprendre(); });
addEventListener('pageshow', e => e.persisted && reprendre()); // retour en arrière depuis un cours

/* ---------- Les outils suivent la notion choisie ; on s'en souvient à la prochaine visite ---------- */
const choix = document.getElementById('notion-outils');
function orienter() {
  document.querySelectorAll('#outils a').forEach(a => a.setAttribute('href', a.getAttribute('href').replace(/^[a-z]+/, choix.value)));
  document.getElementById('centre').textContent = NOTIONS[choix.value];
}
try { choix.value = localStorage.getItem('notion-outils') || 'etat'; } catch { /* navigation privée */ }
if (!choix.value) choix.value = 'etat';
orienter();
choix.onchange = () => { orienter(); try { localStorage.setItem('notion-outils', choix.value); } catch { /* navigation privée */ } };
})();
