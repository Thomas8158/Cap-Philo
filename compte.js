// Comptes élèves : garder ses notes et sa progression, et les retrouver sur tous ses appareils.
// Le navigateur reste la copie de travail (localStorage). Avec un compte, cette copie est
// synchronisée avec Firebase. Sans compte, rien n'est envoyé et Firebase n'est même pas chargé.
(() => {
// Réglages du projet Firebase (publics par nature : ce sont les règles d'accès,
// dans construire/firestore.rules, qui protègent les données). null = comptes fermés.
const CONFIG = {
  apiKey: 'AIzaSyC0O537coSc54PYEbQX5UR6xtLgWBY9IIE',
  authDomain: 'cap-philo.firebaseapp.com',
  projectId: 'cap-philo',
  appId: '1:965271063904:web:12780dfb4e719d991ce205',
};

const RACINE = document.currentScript.src.replace(/compte\.js.*$/, '');
const CLE = /^(notes|jeux):([a-z]+)\/(.+)$/; // notes:etat/cours, jeux:etat/records
const notionIci = document.body.dataset.garde?.split('/')[0] || (decodeURI(location.pathname).match(/\/([a-z]+)\/[^/]*$/) || [])[1]; // une œuvre est gardée avec une notion (site.js)

/* ---------- Ce que contient le navigateur ---------- */
const lire = cle => { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } };
const ecrire = (cle, v) => { try { v == null ? localStorage.removeItem(cle) : localStorage.setItem(cle, JSON.stringify(v)); } catch {} };
const cles = () => { try { return Object.keys(localStorage); } catch { return []; } };
const vide = v => v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
const trie = v => Array.isArray(v) ? v.map(trie) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, trie(v[k])])) : v;
const pareil = (a, b) => JSON.stringify(trie(a)) === JSON.stringify(trie(b));

// { etat: { notes: { cours: [...] }, jeux: { records: {...}, 'texte-intro': '...' } }, ... }
function etatLocal() {
  const tout = {};
  for (const cle of cles()) {
    const [, genre, notion, nom] = CLE.exec(cle) || [];
    const v = genre && lire(cle);
    if (!vide(v)) ((tout[notion] ??= { notes: {}, jeux: {} })[genre])[nom] = v;
  }
  return tout;
}
const RIEN = { notes: {}, jeux: {} };
const local = notion => etatLocal()[notion] || RIEN;

// La page ouverte se met à jour comme si le changement venait d'un autre onglet.
function changer(cle, v) {
  if (pareil(lire(cle), v ?? null)) return;
  ecrire(cle, v);
  dispatchEvent(new StorageEvent('storage', { key: cle }));
}
function poser(notion, etat) {
  const avant = local(notion);
  for (const genre of ['notes', 'jeux'])
    for (const nom of new Set([...Object.keys(avant[genre]), ...Object.keys(etat[genre])])) changer(`${genre}:${notion}/${nom}`, etat[genre][nom]);
}
const vider = () => cles().filter(c => CLE.test(c)).forEach(c => changer(c, null));

/* ---------- Réunir deux versions ----------
   On compare chaque élément à la dernière version synchronisée (la base) : seul ce qui a changé
   d'un côté est repris. Si les deux ont changé, on ne perd jamais un texte écrit par l'élève. */
function trois(b, l, d, conflit) {
  if (pareil(l, d) || pareil(d, b)) return l;
  if (pareil(l, b)) return d;
  if (l === undefined) return d; // effacé d'un côté, modifié de l'autre : on garde
  if (d === undefined) return l;
  return conflit(l, d);
}
const textes = (l, d) => !l || d.includes(l) ? d : !d || l.includes(d) ? l : `${l}\n\n[Autre version, écrite sur un autre appareil]\n${d}`;
// Pour une carte à mémoriser, la dernière réponse compte, d'où qu'elle vienne.
const recente = (l, d) => d.v > l.v ? d : l;
// Dans un brouillon de dissertation, chaque étape est un texte ; ailleurs, un mot ('su', 'revoir') que l'appareil garde tel quel.
const brouillon = (l, d) => typeof l === 'string' && typeof d === 'string' && /\s/.test(l + d) ? textes(l, d) : l;
const noteDouble = (l, d) => ({ ...l, note: textes(l.note || '', d.note || '') });
const meilleur = (l, d) => !l ? d : !d ? l : d[0] / d[1] > l[0] / l[1] ? d : l;
const parId = liste => Object.fromEntries((liste || []).map(a => [a.id, a]));

function chaque(b, l, d, choisir) {
  const sortie = {};
  for (const k of new Set([...Object.keys(d || {}), ...Object.keys(l || {})])) {
    const v = choisir(b?.[k], l?.[k], d?.[k], k);
    if (!vide(v)) sortie[k] = v;
  }
  return sortie;
}
function reunir(b, l, d) {
  return {
    notes: chaque(b.notes, l.notes, d.notes, (x, y, z) => Object.values(chaque(parId(x), parId(y), parId(z), (p, q, r) => trois(p, q, r, noteDouble)))),
    jeux: chaque(b.jeux, l.jeux, d.jeux, (x, y, z, nom) =>
      typeof (y ?? z) === 'string' ? trois(x, y, z, textes)
        : chaque(x, y, z, Array.isArray(Object.values(y ?? z)[0]) ? (p, q, r) => meilleur(q, r) : (p, q, r) => trois(p, q, r, nom === 'memoire' ? recente : brouillon))),
  };
}

/* ---------- Firebase ---------- */
let F, auth, db, eleve = null, etat = 'arret'; // arret, envoi, jour, attente
const marque = () => lire('compte');
const base = () => lire('compte:base') || { notions: {} };
const baseDe = notion => base().notions[notion] || RIEN;
const noterBase = (notion, v) => { const b = base(); b.notions[notion] = v; ecrire('compte:base', b); };

let chargement;
const charger = () => chargement ??= new Promise((ok, non) => {
  const s = document.createElement('script');
  s.src = RACINE + 'firebase.js';
  s.onload = ok;
  s.onerror = () => { s.remove(); chargement = null; non({ code: 'auth/network-request-failed' }); };
  document.head.append(s);
}).then(() => {
  F = window.Firebase;
  const app = F.initializeApp(CONFIG);
  auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] });
  auth.languageCode = 'fr';
  db = F.getFirestore(app);
  return auth.authStateReady();
});

function dire(nouvel) { etat = nouvel; montrer(); document.dispatchEvent(new Event('compte')); }

const dossier = () => F.collection(db, 'eleves', eleve.uid, 'notions');
const contenu = s => s.exists() ? JSON.parse(s.data().donnees) : RIEN;

async function synchroniser(notion, recu) {
  const ref = F.doc(dossier(), notion);
  let avant = local(notion), commun;
  if (pareil(avant, baseDe(notion))) commun = recu ?? contenu(await F.getDoc(ref));
  else await F.runTransaction(db, async t => {
    const distant = contenu(await t.get(ref));
    avant = local(notion);
    commun = reunir(baseDe(notion), avant, distant);
    if (!pareil(commun, distant)) t.set(ref, { donnees: JSON.stringify(commun), maj: F.serverTimestamp() });
  });
  if (!eleve) return;
  poser(notion, reunir(avant, local(notion), commun)); // l'élève a pu écrire pendant l'envoi
  noterBase(notion, commun);
}
const aEnvoyer = () => {
  const l = etatLocal(), b = base().notions;
  return [...new Set([...Object.keys(l), ...Object.keys(b)])].filter(n => !pareil(l[n] || RIEN, b[n] || RIEN));
};

// Une synchronisation à la fois. `tout` relit aussi les notions modifiées ailleurs.
let file = Promise.resolve();
const lancer = (tout = false, lireIci = false) => file = file.then(async () => {
  if (!eleve) return false;
  dire('envoi');
  try {
    const recus = {};
    if (tout) (await F.getDocs(dossier())).forEach(s => { recus[s.id] = contenu(s); });
    for (const n of new Set([...Object.keys(recus), ...(tout ? Object.keys(base().notions) : []), ...(lireIci && notionIci ? [notionIci] : []), ...aEnvoyer()]))
      await synchroniser(n, tout ? recus[n] ?? RIEN : undefined);
    if (eleve) dire('jour');
    return true;
  } catch (e) {
    console.warn('Synchronisation impossible :', e);
    if (eleve) dire('attente');
    return false;
  }
});

let minuteur;
document.addEventListener('sauvegarde', () => { if (!eleve) return; clearTimeout(minuteur); minuteur = setTimeout(lancer, 2500); });
document.addEventListener('visibilitychange', () => {
  if (!eleve) return;
  clearTimeout(minuteur);
  if (document.hidden) { if (aEnvoyer().length) lancer(); } else lancer(false, true);
});
addEventListener('online', () => eleve && lancer(false, true));

/* ---------- Entrer, sortir, supprimer ---------- */
async function accueillir(u, garder) {
  // Les notes d'un autre élève ne doivent jamais passer dans ce compte sans accord.
  if (!garder) vider();
  if (!garder || base().uid !== u.uid) ecrire('compte:base', { uid: u.uid, notions: {} });
  ecrire('compte', { uid: u.uid, email: u.email });
  eleve = u;
  return lancer(true);
}
function partir() {
  eleve = null; clearTimeout(minuteur);
  ecrire('compte', null); ecrire('compte:base', null);
}
const entree = methode => async (email, mdp, garder) => { await charger(); return accueillir((await F[methode](auth, email, mdp)).user, garder); };

const Compte = window.Compte = {
  ouvert: !!CONFIG, progres: etatLocal,
  get email() { return marque()?.email; },
  get etat() { return etat; },
  creer: entree('createUserWithEmailAndPassword'),
  entrer: entree('signInWithEmailAndPassword'),
  async oublie(email) { await charger(); return F.sendPasswordResetEmail(auth, email); },
  // Rend false, sans rien effacer, si des notes n'ont pas pu partir.
  async sortir(quandMeme) {
    clearTimeout(minuteur);
    if (!quandMeme && !(await lancer() && !aEnvoyer().length)) return false;
    await charger(); await F.signOut(auth);
    partir(); vider(); dire('arret');
    return true;
  },
  async supprimer(mdp) {
    await charger();
    const u = auth.currentUser;
    await F.reauthenticateWithCredential(u, F.EmailAuthProvider.credential(u.email, mdp));
    clearTimeout(minuteur); await file;
    const docs = await F.getDocs(dossier());
    eleve = null; // plus aucun envoi à partir d'ici
    try { await Promise.all(docs.docs.map(d => F.deleteDoc(d.ref))); await F.deleteUser(u); }
    catch (e) { eleve = u; throw e; }
    partir(); vider(); dire('arret');
  },
  // Reprend une sauvegarde : l'ajoute à ce qui est ici, ou remplace tout. Rend false si le navigateur a refusé d'en écrire une partie.
  restaurer(donnees, remplacer) {
    const avant = etatLocal();
    let complet = true;
    for (const n of new Set([...Object.keys(avant), ...Object.keys(donnees)])) {
      const voulu = remplacer ? donnees[n] || RIEN : reunir(RIEN, avant[n] || RIEN, donnees[n] || RIEN);
      poser(n, voulu);
      complet = pareil(local(n), voulu) && complet;
    }
    document.dispatchEvent(new Event('sauvegarde'));
    return complet;
  },
  // Où sont gardées les notes, à afficher sous les listes de notes et de scores.
  phrase(quoi) {
    const s = document.createElement('span');
    s.dataset.gardees = quoi;
    s.append(!marque() ? `${quoi} restent dans ce navigateur, sur cet appareil.`
      : etat === 'attente' ? `${quoi} n’ont pas encore pu partir dans ton compte. Elles sont gardées ici, et l’envoi reprendra tout seul.`
      : `${quoi} sont dans ton compte : tu les retrouves sur tous tes appareils.`);
    if (CONFIG && !marque()) {
      const a = document.createElement('a');
      a.href = RACINE + 'compte.html'; a.textContent = 'Crée un compte';
      s.append(' ', a, ' pour les retrouver partout.');
    }
    return s;
  },
};

/* ---------- Le lien « Mon compte », en haut de chaque page ---------- */
let lien;
function montrer() {
  document.querySelectorAll('[data-gardees]').forEach(s => s.replaceWith(Compte.phrase(s.dataset.gardees)));
  if (!lien) return;
  const nom = marque() ? 'Mon compte' : 'Se connecter';
  lien.lastChild.textContent = nom;
  lien.classList.toggle('connecte', !!marque());
  lien.title = marque() ? `${marque().email}${etat === 'attente' ? ' (envoi en attente)' : ''}` : 'Garder ses notes et sa progression';
}
if (!CONFIG) return;
const theme = document.getElementById('theme');
lien = document.createElement('a');
lien.className = 'lien-compte'; lien.href = RACINE + 'compte.html';
lien.innerHTML = '<svg class="ico" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="16" r="9"/><path d="M7 42c1.5-10 8-15 17-15s15.5 5 17 15"/></svg><span></span>';
const menu = document.querySelector('.barre nav');
if (menu) menu.append(lien); else theme.before(lien);
if (/\/compte\.html$/.test(location.pathname)) lien.setAttribute('aria-current', 'page');
montrer();

if (marque()) charger().then(() => {
  if (auth.currentUser?.uid === marque()?.uid) { eleve = auth.currentUser; return lancer(document.body.dataset.compte === 'tout', true); }
  // Session finie (compte supprimé ailleurs, mot de passe changé) : les notes restent dans ce navigateur.
  ecrire('compte', null); dire('arret');
}, () => dire('attente'));
addEventListener('storage', e => { // connexion ou déconnexion dans un autre onglet
  if (e.key !== 'compte' || !e.isTrusted) return;
  if (document.body.dataset.compte) location.reload();
  else { if (!marque()) eleve = null; montrer(); }
});
})();
