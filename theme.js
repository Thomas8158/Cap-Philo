// Chargé dans <head>, avant l'affichage, pour éviter un flash clair en mode sombre.
const racine = document.documentElement;
let choix;
try { choix = localStorage.getItem('theme'); } catch {}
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
