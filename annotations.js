// Ce que notes.js (dans les cours) et espace-notes.js (dans « Mon espace ») partagent : les sortes d'annotations et leur export.
// Une annotation est rangée dans notes:<notion>/<page> sous la forme { id, style, ancre, debut, fin, texte, note, titre }.
(() => {
const { el, OEUVRES } = window.Site;
const PAGES = { cours: 'Cours complet', 'cours-allege': 'Cours allégé', auteurs: 'Auteurs', fiche: 'Fiche', ...Object.fromEntries(Object.entries(OEUVRES).map(([p, { nom }]) => [p, nom])) };
const STYLES = {
  idee: { nom: 'Idée clé, thèse', court: 'Idée clé' },
  citation: { nom: 'Citation, œuvre', court: 'Citation' },
  exemple: { nom: 'Exemple, contre-exemple', court: 'Exemple' },
  probleme: { nom: 'Ce qui me pose problème', court: 'Problème' },
  entoure: { nom: 'Entouré', court: 'Entourer' },
  souligne: { nom: 'Souligné', court: 'Souligner' },
  avant: { nom: 'Mis en avant', court: 'Mettre en avant' },
  note: { nom: 'Note seule', court: 'Note' },
};
const propre = t => t.replace(/\s+/g, ' ').trim();
const abreger = (t, max = 220) => { const p = propre(t); return p.length > max ? p.slice(0, max - 10) + '…' : p; };
const titreDe = ({ a, p, n }) => [n, PAGES[p], a.titre].filter(Boolean).join(' · ');

/* Une liste d'annotations [{ a, p, n }] : a l'annotation, p sa page, n le nom de sa notion quand il y en a plusieurs. */
function enTexte(titre, liste, format) {
  const md = format === 'md', lignes = [md ? `# ${titre}` : titre.toUpperCase(), ''];
  let avant;
  for (const x of liste) {
    const partie = titreDe(x), { a } = x;
    if (partie !== avant) lignes.push(md ? `## ${partie}` : partie.toUpperCase(), '');
    avant = partie;
    lignes.push(md ? `**${STYLES[a.style].nom}**\n> ${propre(a.texte)}` : `[${STYLES[a.style].nom}] ${propre(a.texte)}`);
    if (a.note.trim()) lignes.push(md ? `\nMa note : ${a.note.trim()}` : `    Ma note : ${a.note.trim()}`);
    lignes.push('');
  }
  return lignes.join('\n');
}
function telecharger(nom, contenu, type = 'text/plain') {
  const lien = el('a', { href: URL.createObjectURL(new Blob([contenu], { type: `${type};charset=utf-8` })), download: nom });
  document.body.append(lien); lien.click(); lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
}
let feuille;
function imprimer(titre, liste) {
  feuille?.remove();
  feuille = el('article', { class: 'ma-version' }, el('h1', {}, titre));
  let avant;
  for (const x of liste) {
    const partie = titreDe(x), { a } = x;
    if (partie !== avant) feuille.append(el('h2', {}, partie));
    avant = partie;
    feuille.append(el('div', { class: `billet carte-${a.style}` }, el('p', { class: 'type' }, STYLES[a.style].nom), el('p', { class: 'extrait' }, propre(a.texte)), a.note.trim() ? el('p', { class: 'ma-note' }, a.note.trim()) : null));
  }
  document.body.append(feuille); document.body.classList.add('imprime-notes');
  setTimeout(() => print(), 50);
}
addEventListener('afterprint', () => { feuille?.remove(); feuille = null; document.body.classList.remove('imprime-notes'); });

window.Annotations = { PAGES, STYLES, propre, abreger, enTexte, telecharger, imprimer };
})();
