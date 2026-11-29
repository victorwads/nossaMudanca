export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export type FirebaseEnv = Partial<Record<keyof FirebaseWebConfig, string | undefined>>;

/** Retorna a configuração do Firebase somente quando todas as variáveis obrigatórias existem. */
export function readFirebaseConfig(env: FirebaseEnv): FirebaseWebConfig | null {
  const { apiKey, authDomain, projectId, appId, measurementId } = env;
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: env.storageBucket ?? '',
    messagingSenderId: env.messagingSenderId ?? '',
    ...(measurementId ? { measurementId } : {}),
  };
}

export const firebaseConfig = readFirebaseConfig({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
});

export const isFirebaseConfigured = firebaseConfig !== null;
/** Em desenvolvimento o app sempre usa os emuladores locais (Docker); o build de produção usa o Firebase real. */
export const useFirebaseEmulators = import.meta.env.DEV;
