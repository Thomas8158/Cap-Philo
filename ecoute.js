// Lecture à voix haute du cours ou de la fiche, avec la voix de l'appareil.
(() => {
const { main, dock, el, icone, lire, ecrire, dire } = window.Lecture;
const parle = window.speechSynthesis;
const HORS = '.imprimer, .versions, .etapes, .bilan-trous, #videos, #sources, .rang, .legende, thead';
const LUS = 'h1, h2, h3, h4, h5, p, li, dt, dd, td, th, summary, q, blockquote footer';
let blocs = [], iBloc = 0, iPhrase = 0, phrases = [], enCours = false, jeton = 0;
let vitesse = lire('ecoute:vitesse') || 1, voix;

const choisirVoix = () => { const v = parle.getVoices().filter(v => /^fr/i.test(v.lang)); voix = v.find(x => x.name === lire('ecoute:voix')) || v.find(x => /natural|google|premium|enhanced/i.test(x.name)) || v.find(x => x.lang === 'fr-FR') || v[0]; return v; };

function preparer() {
  blocs = [...main.querySelectorAll(LUS)].filter(e =>
    !e.closest(HORS) && !e.querySelector(LUS) && e.textContent.trim() && (!e.closest('details:not([open])') || e.matches('summary')));
}
// Des phrases courtes : certains navigateurs coupent les longs textes au bout de quelques secondes.
function decouper(bloc) {
  const t = bloc.textContent.replace(/\bch\.\s*/g, 'chapitre ').replace(/§\s*/g, 'paragraphe ').replace(/av\. J\.-C\./g, 'avant Jésus-Christ').replace(/\s+/g, ' ').trim();
  return (t.match(/[^.!?;:…]+[.!?;:…»\s]*|[.!?;:…]+/g) || [t]).reduce((r, p) => { if (r.length && (r.at(-1) + p).length < 180) r[r.length - 1] += p; else r.push(p); return r; }, []);
}
function marquer(bloc) {
  main.querySelector('.lu')?.classList.remove('lu');
  if (!bloc) return;
  bloc.classList.add('lu');
  const r = bloc.getBoundingClientRect();
  if (r.top < 80 || r.bottom > innerHeight - 200) bloc.scrollIntoView({ block: 'center' });
}
function direPhrase() {
  const moi = ++jeton;
  parle.cancel();
  const bloc = blocs[iBloc];
  if (!bloc) { arreter(); return; }
  if (!iPhrase) { phrases = decouper(bloc); marquer(bloc); }
  const u = new SpeechSynthesisUtterance(phrases[iPhrase]);
  u.lang = 'fr-FR'; u.rate = vitesse; if (voix) u.voice = voix;
  u.onend = () => { if (moi !== jeton || !enCours) return; if (++iPhrase >= phrases.length) { iPhrase = 0; iBloc++; } direPhrase(); };
  u.onerror = e => { if (moi === jeton && !/interrupted|canceled/.test(e.error)) { pause(); dire('La lecture s’est arrêtée. Ton appareil n’a peut-être pas de voix française.'); } };
  parle.speak(u);
}
function jouer() { enCours = true; maj(); direPhrase(); }
function pause() { enCours = false; jeton++; parle.cancel(); maj(); }
function arreter() { pause(); marquer(); iPhrase = 0; }
function sauter(pas) { iBloc = Math.max(0, Math.min(blocs.length - 1, iBloc + pas)); iPhrase = 0; if (enCours) direPhrase(); else { phrases = decouper(blocs[iBloc]); marquer(blocs[iBloc]); } }
function depuisIci() {
  const s = getSelection(), choisi = !s.isCollapsed && main.contains(s.anchorNode) && s.anchorNode.parentElement.closest(LUS);
  const i = choisi ? blocs.findIndex(b => b === choisi || choisi.contains(b)) : blocs.findIndex(b => b.getBoundingClientRect().top > 70);
  iBloc = Math.max(0, i); iPhrase = 0;
}

const lecture = el('button', { type: 'button', class: 'rond', onclick: () => enCours ? pause() : jouer() });
const selectVoix = el('select', { 'aria-label': 'Voix', onchange: e => { ecrire('ecoute:voix', e.target.value); choisirVoix(); if (enCours) direPhrase(); } });
const regie = el('section', { class: 'regie', 'aria-label': 'Écouter la page', hidden: true },
  el('div', { class: 'commandes' },
    el('button', { type: 'button', class: 'rond', 'aria-label': 'Passage précédent', onclick: () => sauter(-1) }, icone('M18 6l-8 6 8 6zM6 6v12')),
    lecture,
    el('button', { type: 'button', class: 'rond', 'aria-label': 'Passage suivant', onclick: () => sauter(1) }, icone('M6 6l8 6-8 6zM18 6v12')),
    el('button', { type: 'button', class: 'ici', onclick: () => { preparer(); depuisIci(); jouer(); } }, 'Lire à partir d’ici')),
  el('div', { class: 'commandes' },
    el('label', {}, 'Vitesse ', el('select', { onchange: e => { vitesse = +e.target.value; ecrire('ecoute:vitesse', vitesse); if (enCours) direPhrase(); } },
      ...[0.8, 1, 1.2, 1.5].map(v => el('option', { value: v, selected: v === vitesse }, `× ${String(v).replace('.', ',')}`)))),
    selectVoix));
function maj() {
  lecture.replaceChildren(icone(enCours ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'));
  lecture.setAttribute('aria-label', enCours ? 'Pause' : 'Lire');
}
function majVoix() {
  const v = choisirVoix();
  selectVoix.replaceChildren(...v.map(x => el('option', { value: x.name, selected: x === voix }, x.name.replace(/^(Microsoft|Google) /, '').replace(/ - French.*$/, ''))));
  selectVoix.hidden = v.length < 2;
}
const bouton = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => {
  const ouvrir = regie.hidden;
  if (ouvrir && !parle) { dire('Ce navigateur ne sait pas lire à voix haute.'); return; }
  regie.hidden = !ouvrir; bouton.setAttribute('aria-pressed', ouvrir);
  if (ouvrir) { majVoix(); preparer(); depuisIci(); jouer(); } else arreter();
} }, icone('M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'), 'Écouter');
dock.append(bouton);
let regies = document.querySelector('.regies');
if (!regies) document.body.append(regies = el('div', { class: 'regies' }));
regies.append(regie);
maj();
if (parle) parle.onvoiceschanged = majVoix;
addEventListener('pagehide', () => parle?.cancel());
})();
