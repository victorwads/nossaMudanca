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

/** Configuração web pública do projeto (não é segredo); variáveis VITE_FIREBASE_* sobrescrevem. */
const NOSSA_MUDANCA_FIREBASE: FirebaseWebConfig = {
  apiKey: 'AIzaSyDg8uBt6Hdo1FuUJFcZ1r4mUGDVPECt4Bs',
  authDomain: 'nossamudanca.firebaseapp.com',
  projectId: 'nossamudanca',
  storageBucket: 'nossamudanca.firebasestorage.app',
  messagingSenderId: '106981619445',
  appId: '1:106981619445:web:3e16becaf8bcadd78637bc',
  measurementId: 'G-62KLETY03Y',
};

export const firebaseConfig = readFirebaseConfig({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? NOSSA_MUDANCA_FIREBASE.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? NOSSA_MUDANCA_FIREBASE.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? NOSSA_MUDANCA_FIREBASE.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? NOSSA_MUDANCA_FIREBASE.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? NOSSA_MUDANCA_FIREBASE.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? NOSSA_MUDANCA_FIREBASE.appId,
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? NOSSA_MUDANCA_FIREBASE.measurementId,
});

export const isFirebaseConfigured = firebaseConfig !== null;

// As mesmas portas são publicadas pelo Compose e configuradas em firebase.json.
export const firebaseEmulatorPorts = { auth: 2302, firestore: 2303, storage: 2304 } as const;
/** Em desenvolvimento o app sempre usa os emuladores locais (Docker); o build de produção usa o Firebase real. */
export const useFirebaseEmulators = import.meta.env.DEV;
