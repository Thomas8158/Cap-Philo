// Chargé dans <head>, avant l'affichage, pour éviter un flash clair en mode sombre.
const racine = document.documentElement;
let choix;
try { choix = localStorage.getItem('theme'); } catch {}
{ // L'icône de l'onglet et celle de l'écran d'accueil, au même endroit pour toutes les pages
  const images = document.currentScript.src.replace(/theme\.js.*$/, 'images/');
  for (const [rel, fichier] of [['icon', 'icone.svg'], ['apple-touch-icon', 'icone-180.png']]) document.head.append(Object.assign(document.createElement('link'), { rel, href: images + fichier }));
  document.head.append(Object.assign(document.createElement('meta'), { name: 'theme-color', content: '#1b2444' }));
}
racine.dataset.theme = choix || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

addEventListener('DOMContentLoaded', () => {
  const bouton = document.getElementById('theme');
  const maj = () => bouton.setAttribute('aria-pressed', racine.dataset.theme === 'dark');
  bouton.onclick = () => {
    racine.dataset.theme = racine.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', racine.dataset.theme); } catch {}
    maj();
  };
  maj();
});
