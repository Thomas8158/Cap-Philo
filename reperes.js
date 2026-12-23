// Les exercices de reperes.html : trois ou quatre phrases à classer pour chaque repère, et dix phrases au hasard. Données : donnees/reperes.js (fabriqué par construire/reperes_bac.py).
(() => {
const { el } = window.Site, REPERES = window.REPERES;
const { bouton, melanger, retour, voirAvant, choisir, garder, relire } = window.Exercices;

// Rangé avec la première notion du repère : { 'croire-savoir': 'su' }.
const cle = notion => `jeux:${notion}/reperes`, etat = ([id, , notion]) => (relire(cle(notion)) || {})[id];
const noter = ([id, , notion], ok) => garder(cle(notion), { ...relire(cle(notion)), [id]: ok ? 'su' : 'revoir' });
const SUR = { su: 'Réussi', revoir: 'À revoir' };

/* Pose les phrases l'une après l'autre dans « lieu », puis appelle fin(nombre de bonnes réponses, repères manqués). */
function serie(lieu, phrases, fin) {
  let i = 0, bonnes = 0; const manques = new Set();
  function poser(premiere) {
    const [r, [phrase, juste, pourquoi]] = phrases[i], question = el('p', { class: 'question-repere', tabindex: '-1' }, phrase);
    lieu.replaceChildren(el('p', { class: 'aide' }, `Phrase ${i + 1} sur ${phrases.length}`), question, choisir(r[3].map((texte, k) => ({ texte, k })), o => o.k === juste, ok => {
      ok ? bonnes++ : manques.add(r);
      const suivante = bouton(++i < phrases.length ? 'Phrase suivante' : 'Voir le résultat', () => i < phrases.length ? poser() : fin(bonnes, manques));
      const avis = retour(ok, ok ? 'Exact.' : `Plutôt : ${r[3][juste].toLowerCase()}.`, el('p', {}, pourquoi));
      lieu.append(avis, el('p', { class: 'suite' }, suivante)); voirAvant(lieu.lastChild); suivante.focus({ preventScroll: true });
    }));
    if (!premiere) question.focus({ preventScroll: true });
    voirAvant(lieu);
  }
  poser();
}

for (const r of REPERES) {
  const lieu = el('div', { class: 'jeu-repere' });
  document.getElementById(r[0]).append(lieu);
  const accueil = () => {
    const e = etat(r);
    lieu.replaceChildren(el('p', { class: 'suite' }, bouton(e ? 'Refaire l’exercice' : `M’exercer sur ${r[4].length} phrases`, () => serie(lieu, melanger(r[4]).map(p => [r, p]), bonnes => {
      const ok = bonnes === r[4].length; noter(r, ok); accueil();
      lieu.prepend(retour(ok, ok ? 'Tu sais utiliser ce repère.' : `${bonnes} sur ${r[4].length}. À revoir.`, ok ? el('p', {}, 'Trouve maintenant un exemple à toi : c’est lui que tu retiendras.') : el('p', {}, 'Relis la différence et l’exemple, puis recommence.')));
      lieu.querySelector('.bouton').focus({ preventScroll: true });
    }), 'bouton secondaire'), e ? el('span', { class: `etat-repere ${e}` }, SUR[e]) : null));
  };
  accueil();
}

const melange = document.getElementById('melange');
const debut = (...avant) => melange.replaceChildren(...avant, el('p', { class: 'suite' }, bouton(avant.length ? 'Dix autres phrases' : 'Dix phrases au hasard', () => {
  // Dix repères différents, une phrase de chacun.
  serie(melange, melanger(REPERES).slice(0, 10).map(r => [r, melanger(r[4])[0]]), (bonnes, manques) => {
    debut(retour(bonnes >= 8, `${bonnes} sur 10.`, manques.size ? el('p', {}, 'À relire : ', [...manques].flatMap((r, i) => [i ? ', ' : '', el('a', { href: `#${r[0]}` }, r[1])]), '.') : el('p', {}, 'Aucune erreur.')));
    melange.querySelector('.bouton').focus({ preventScroll: true });
  });
})));
debut();
})();
