import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { bindLocalFirestoreAuth } from './firestoreLocalFirst';
import { firebaseConfig, firebaseEmulatorPorts, useFirebaseEmulators } from './env';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
}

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
      connectAuthEmulator(auth, `http://${host}:${firebaseEmulatorPorts.auth}`, {
        disableWarnings: true,
      });
      connectFirestoreEmulator(db, host, firebaseEmulatorPorts.firestore);
      connectStorageEmulator(storage, host, firebaseEmulatorPorts.storage);
    }
    bindLocalFirestoreAuth(db, auth);
    services = { app, auth, db, storage };
  }
  return services;
}

/**
 * Encerra o Firestore e apaga o cache offline (IndexedDB). Depois disso a instância não serve
 * mais: quem chama deve recarregar a página. Falha se outra aba do app estiver aberta.
 */
export async function clearFirestoreOfflineCache(): Promise<void> {
  const current = getFirebase();
  if (!current) return;
  await terminate(current.db);
  await clearIndexedDbPersistence(current.db);
}
