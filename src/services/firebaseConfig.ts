
// Fix: Use Firebase v8 compat imports to match the namespaced syntax used in the code.
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import "firebase/compat/auth";
import "firebase/compat/storage";
import "firebase/compat/analytics";

// Configuração oficial do Firebase - talos-capricornio-app
export const firebaseConfig = {
  apiKey: "AIzaSyAgOhrsEJ1RJUnMbbrjvv9SqDBRPBTPE_k",
  authDomain: "talos-capricornio-app.firebaseapp.com",
  projectId: "talos-capricornio-app",
  storageBucket: "talos-capricornio-app.firebasestorage.app",
  messagingSenderId: "184466357457",
  appId: "1:184466357457:web:916b4715485263bed119f0"
};

// Inicializa o Firebase - v8 initialization pattern
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// Inicializa o Analytics
let analytics: firebase.analytics.Analytics | null = null;
/* 
if (typeof window !== 'undefined') {
  try {
    analytics = firebase.analytics();
  } catch (e) {
    console.warn("Failed to initialize Firebase Analytics. Check API key validity.", e);
  }
}
*/
export { analytics };

// Inicializa o Firestore
export const db = firebase.firestore();

// Configura Firestore para usar Long Polling e persistência offline resiliente
try {
  db.settings({
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true,
    merge: true,
  } as any);
} catch (e) {
  // Configurações já aplicadas
}

if (typeof window !== 'undefined') {
  db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
    if (err.code !== 'failed-precondition' && err.code !== 'unimplemented') {
      console.warn("Firestore persistence warning:", err);
    }
  });
}

// Inicializa a Autenticação e exporta
export const auth = firebase.auth();

// Inicializa o Storage e exporta
export const storage = firebase.storage();

