// Fabrique ../firebase.js : seulement ce que compte.js utilise, dans un script classique.
// À relancer pour changer de version :
//   npm install --prefix /tmp/sdk firebase esbuild
//   NODE_PATH=/tmp/sdk/node_modules /tmp/sdk/node_modules/.bin/esbuild construire/firebase.js --bundle --minify --format=iife --global-name=Firebase --target=es2020 --legal-comments=none --outfile=firebase.js
export { initializeApp } from 'firebase/app';
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
  EmailAuthProvider, reauthenticateWithCredential, deleteUser,
} from 'firebase/auth';
export { getFirestore, collection, doc, getDoc, getDocs, deleteDoc, runTransaction, serverTimestamp } from 'firebase/firestore/lite';
