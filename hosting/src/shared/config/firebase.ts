import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { firebaseConfig, useFirebaseEmulators } from './env';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
}

const AUTH_EMULATOR_PORT = 9099;
const FIRESTORE_EMULATOR_PORT = 8080;
const STORAGE_EMULATOR_PORT = 9199;

let services: FirebaseServices | null = null;

/** SDK do Firebase inicializado sob demanda; `null` quando o app roda em modo local. */
export function getFirebase(): FirebaseServices | null {
  if (!firebaseConfig) return null;
  if (!services) {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    // Cache persistente (IndexedDB, várias abas): leituras offline e sincronização ao voltar.
    const db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    const storage = getStorage(app);
    if (useFirebaseEmulators) {
      const host = window.location.hostname;
      connectAuthEmulator(auth, `http://${host}:${AUTH_EMULATOR_PORT}`, {
        disableWarnings: true,
      });
      connectFirestoreEmulator(db, host, FIRESTORE_EMULATOR_PORT);
      connectStorageEmulator(storage, host, STORAGE_EMULATOR_PORT);
    }
    services = { app, auth, db, storage };
  }
  return services;
}
