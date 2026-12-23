// Pages d'une œuvre étudiée : le questionnaire à cocher et les vidéos qui se regardent sans quitter la page.
(() => {
const { el } = window.Site;

/* ---------- Se tester : une bonne réponse, plusieurs, ou aucune ---------- */
document.querySelectorAll('.qcm').forEach(q => {
  const justes = q.dataset.juste.split(' ').filter(Boolean), cases = [...q.querySelectorAll('input')], correction = q.querySelector('details');
  const verdict = el('span', { class: 'verdict', role: 'status' });
  const bouton = el('button', { type: 'button', class: 'bouton secondaire' }, 'Vérifier');
  const effacer = () => { verdict.textContent = ''; cases.forEach(c => c.parentElement.removeAttribute('data-etat')); };
  bouton.onclick = () => {
    const fautes = cases.filter(c => c.checked !== justes.includes(c.value));
    cases.forEach(c => { c.parentElement.dataset.etat = justes.includes(c.value) ? 'juste' : c.checked ? 'faux' : ''; });
    verdict.textContent = fautes.length ? `${fautes.length} réponse${fautes.length > 1 ? 's' : ''} à revoir.` : 'C’est juste.';
    correction.open = true;
  };
  cases.forEach(c => c.addEventListener('change', effacer));
  correction.before(el('p', { class: 'gestes' }, bouton, verdict));
});

/* ---------- Regarder une vidéo ici ----------
   Rien n'est demandé à YouTube avant le clic. Ouvert depuis un fichier, le lecteur de YouTube refuse de marcher : il reste le lien.
   Le texte du bouton est écrit par la feuille de style, pour ne rien changer au texte que l'élève surligne. */
if (location.protocol.startsWith('http')) document.querySelectorAll('[data-video]').forEach(li => {
  const titre = li.querySelector('a').textContent;
  const bouton = el('button', { type: 'button', class: 'voir-ici', 'aria-label': `Regarder ici : ${titre}`, 'aria-expanded': 'false' });
  let cadre;
  bouton.onclick = () => {
    if (cadre) { cadre.remove(); cadre = null; } // fermer arrête la vidéo
    else {
      cadre = el('div', { class: 'lecteur' }, el('iframe', { src: `https://www.youtube-nocookie.com/embed/${li.dataset.video}?rel=0`, title: titre, allow: 'encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' }));
      li.append(cadre);
    }
    bouton.setAttribute('aria-expanded', String(!!cadre));
  };
  li.append(bouton);
});
})();
