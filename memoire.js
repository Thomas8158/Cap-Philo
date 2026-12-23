// La révision espacée : une carte sue revient de plus en plus tard, une carte ratée revient le lendemain.
// Rangé dans jeux:<notion>/memoire : { numéro de la carte: { n: réussites de suite, d: jour où elle revient, v: jour de la dernière réponse } }.
// Les jours sont comptés depuis 1970, à l'heure de l'élève.
(() => {
const { lire } = window.Site;
const ATTENTES = [1, 1, 3, 7, 15, 35, 80, 150]; // en jours, selon le nombre de réussites de suite
const MAITRISEE = 4; // réussie quatre fois de suite, à des jours différents
const EPREUVE = Date.UTC(2027, 5, 14) / 864e5; // le 14 juin 2027 : à changer pour la session suivante, avec bac.html

const jour = (date = new Date()) => Math.floor((date.getTime() - date.getTimezoneOffset() * 6e4) / 864e5);
const cache = {}; // secours si le navigateur refuse d'enregistrer
const relire = cle => lire(cle) ?? cache[cle] ?? {};
function garder(cle, v) {
  cache[cle] = v;
  try { Object.keys(v).length ? localStorage.setItem(cle, JSON.stringify(v)) : localStorage.removeItem(cle); document.dispatchEvent(new Event('sauvegarde')); } catch { /* navigation privée */ }
}
const cle = n => `jeux:${n}/memoire`, cleCartes = n => `jeux:${n}/cartes`;

/* Ce que l'on sait d'une carte. Une carte classée avant l'arrivée des dates est à revoir dès aujourd'hui. */
function fiches(n) {
  const dates = relire(cle(n)), sortie = {};
  for (const [id, etat] of Object.entries(relire(cleCartes(n)))) sortie[id] = { n: etat === 'su' ? 1 : 0, d: 0, v: 0 };
  return { ...sortie, ...dates };
}
function prochaine(f, su, t = jour()) {
  if (!su) return { n: 0, d: t + 1, v: t };
  if (f?.v && t < f.d) return f; // revue en avance : cela ne prouve pas qu'on s'en souvient plus longtemps
  const reussites = (f?.n || 0) + 1;
  let d = t + ATTENTES[Math.min(reussites, ATTENTES.length - 1)];
  if (t < EPREUVE - 2) d = Math.max(t + 1, Math.min(d, EPREUVE - 2)); // tout repasse au moins une fois avant l'épreuve
  return { n: reussites, d, v: t };
}
function repondre(n, id, su) {
  garder(cle(n), { ...relire(cle(n)), [id]: prochaine(fiches(n)[id], su) });
  garder(cleCartes(n), { ...relire(cleCartes(n)), [id]: su ? 'su' : 'revoir' });
}
function oublier(n, ids) { const x = { ...relire(cle(n)) }; ids.forEach(id => delete x[id]); garder(cle(n), x); }
const aRevoir = (n, t = jour()) => Object.entries(fiches(n)).filter(([, f]) => f.d <= t).map(([id, f]) => ({ n, id, d: f.d, reussites: f.n }));
/* « demain », « dans 7 jours » : quand une carte reviendrait. */
const delai = (n, id, su) => { const k = prochaine(fiches(n)[id], su).d - jour(); return k <= 1 ? 'demain' : `dans ${k} jours`; };

window.Memoire = { jour, fiches, repondre, oublier, aRevoir, delai, maitrisee: reussites => reussites >= MAITRISEE };
})();
