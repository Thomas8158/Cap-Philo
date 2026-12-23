// Page « Mon compte » : créer un compte, se connecter, voir sa progression, tout supprimer.
(() => {
const C = window.Compte, $ = id => document.getElementById(id);
const NOMS = { art: 'L’art', bonheur: 'Le bonheur', conscience: 'La conscience', devoir: 'Le devoir', etat: 'L’État', inconscient: 'L’inconscient', justice: 'La justice', langage: 'Le langage', liberte: 'La liberté', nature: 'La nature', raison: 'La raison', religion: 'La religion', science: 'La science', technique: 'La technique', temps: 'Le temps', travail: 'Le travail', verite: 'La vérité' };
const nombre = (n, mot, fin = '') => `${n} ${mot}${n > 1 ? 's' : ''}${fin && ` ${fin}${n > 1 ? 's' : ''}`}`;
const RESEAU = 'Pas de connexion à Internet pour l’instant. Réessaie dans un moment.';
const ERREURS = {
  'auth/email-already-in-use': 'Il existe déjà un compte avec cette adresse. Choisis « Se connecter ».',
  'auth/invalid-email': 'Cette adresse e-mail n’est pas valide.',
  'auth/invalid-credential': 'L’adresse ou le mot de passe ne correspond pas.',
  'auth/wrong-password': 'Le mot de passe ne correspond pas.',
  'auth/user-not-found': 'L’adresse ou le mot de passe ne correspond pas.',
  'auth/weak-password': 'Ce mot de passe est trop facile à deviner. Prends-en un plus long.',
  'auth/password-does-not-meet-requirements': 'Ce mot de passe est trop facile à deviner. Prends-en un plus long.',
  'auth/too-many-requests': 'Trop d’essais. Attends quelques minutes, ou change de mot de passe.',
  'auth/network-request-failed': RESEAU, unavailable: RESEAU,
};
const dire = (id, texte, souci = false) => { $(id).textContent = texte; $(id).classList.toggle('souci', souci); };
const erreur = (id, e) => { console.warn(e); dire(id, ERREURS[e?.code] || 'Ça n’a pas marché. Réessaie dans un moment.', true); };
async function pendant(bouton, faire, message) {
  bouton.disabled = true;
  try { return await faire(); } catch (e) { erreur(message, e); } finally { bouton.disabled = false; }
}

/* ---------- Ce que la page montre ---------- */
function progression() {
  const lignes = Object.entries(C.progres()).filter(([n]) => NOMS[n]).sort(([a], [b]) => a.localeCompare(b)).map(([n, { notes, jeux }]) => {
    const passages = Object.values(notes).flat().length, exercices = Object.keys(jeux.records || {}).length;
    const cartes = Object.values(jeux.cartes || {}).filter(x => x === 'su').length, textes = Object.keys(jeux).filter(k => !['records', 'cartes'].includes(k)).length;
    const faits = [passages && nombre(passages, 'passage', 'annoté'), exercices && nombre(exercices, 'exercice', 'fait'), cartes && nombre(cartes, 'flashcard', 'acquise'), textes && nombre(textes, 'texte', 'écrit')].filter(Boolean);
    const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span');
    a.href = n + '/cours.html'; a.textContent = NOMS[n]; s.textContent = faits.join(', ');
    li.append(a, s);
    return li;
  });
  $('progres').hidden = !lignes.length;
  $('progres').querySelector('ul').replaceChildren(...lignes);
  return lignes.length;
}
const ETATS = {
  arret: 'On retrouve ton compte…', envoi: 'Synchronisation en cours…', jour: 'Tout est enregistré dans ton compte.',
  attente: 'L’envoi n’a pas marché. Tes notes sont gardées sur cet appareil, et l’envoi reprendra tout seul.',
};
function afficher() {
  $('ferme').hidden = C.ouvert;
  $('dehors').hidden = !C.ouvert || !!C.email;
  $('dedans').hidden = $('reglages').hidden = !C.ouvert || !C.email;
  $('adresse').textContent = C.email ? `Ton adresse : ${C.email}` : '';
  dire('synchro', ETATS[C.etat], C.etat === 'attente');
  const n = progression();
  $('garder').hidden = !n;
  $('garder').querySelector('span').textContent = `Ajouter à mon compte ce qui est déjà noté dans ce navigateur (${nombre(n, 'notion')}). Décoche si ce n’est pas à toi : ce sera effacé d’ici.`;
}

/* ---------- Créer, se connecter ---------- */
const acces = $('acces');
let mode;
function choisir(m) {
  mode = m;
  const neuf = mode === 'creer';
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('valider').textContent = neuf ? 'Créer mon compte' : 'Me connecter';
  $('accord').hidden = $('aide-mdp').hidden = !neuf;
  $('oubli').hidden = neuf;
  acces.accord.required = neuf;
  acces.mdp.autocomplete = neuf ? 'new-password' : 'current-password';
  if (neuf) acces.mdp.minLength = 8; else acces.mdp.removeAttribute('minlength');
  dire('message-acces', '');
}
document.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => choisir(b.dataset.mode); });
acces.onsubmit = e => {
  e.preventDefault();
  dire('message-acces', '');
  pendant($('valider'), async () => {
    await C[mode](acces.email.value.trim(), acces.mdp.value, $('garder').hidden || acces.garder.checked);
    acces.reset(); afficher(); scrollTo(0, 0);
  }, 'message-acces');
};
const lienMdp = (email, message) => C.oublie(email).then(() => dire(message, `Si un compte existe pour ${email}, un e-mail vient de partir avec un lien pour choisir un nouveau mot de passe. Regarde aussi dans les indésirables.`));
$('oubli').onclick = () => {
  if (!acces.email.reportValidity()) return;
  pendant($('oubli'), () => lienMdp(acces.email.value.trim(), 'message-acces'), 'message-acces');
};

/* ---------- Une fois connecté ---------- */
const sortir = (bouton, quandMeme) => pendant(bouton, async () => {
  const parti = await C.sortir(quandMeme);
  $('sortir-quand-meme').hidden = parti;
  dire('message-sortie', parti ? '' : 'Tes dernières notes n’ont pas pu partir dans ton compte. Si tu te déconnectes maintenant, elles seront perdues.', true);
  if (parti) { choisir('entrer'); dire('message-acces', 'C’est fait. Tes notes t’attendent dans ton compte.'); }
}, 'message-sortie');
$('sortir').onclick = () => sortir($('sortir'), false);
$('sortir-quand-meme').onclick = () => sortir($('sortir-quand-meme'), true);
$('changer').onclick = () => pendant($('changer'), () => lienMdp(C.email, 'message-donnees'), 'message-donnees');
$('telecharger').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ compte: C.email, donnees: C.progres() }, null, 2)], { type: 'application/json' }));
  a.download = 'bac-philo-mes-donnees.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const suppression = $('suppression');
const ouvrir = oui => { suppression.hidden = !oui; $('supprimer').setAttribute('aria-expanded', String(oui)); dire('message-donnees', ''); suppression.reset(); (oui ? suppression.mdp : $('supprimer')).focus(); };
$('supprimer').onclick = () => ouvrir(suppression.hidden);
$('renoncer').onclick = () => ouvrir(false);
suppression.onsubmit = e => {
  e.preventDefault();
  pendant(suppression.querySelector('.danger'), async () => {
    await C.supprimer(suppression.mdp.value);
    ouvrir(false); choisir('creer');
    dire('message-acces', 'Ton compte et tout ce qu’il contenait sont supprimés.');
  }, 'message-donnees');
};

document.addEventListener('compte', afficher);
addEventListener('storage', afficher);
choisir('creer'); afficher();
})();
