import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { getFirebase } from '@/shared/config/firebase';
import { currentPlatform, isIos, isStandaloneDisplay } from '@/shared/platform/display';
import type { Session } from '../models/session';

/** Erros em que o popup não funciona no ambiente e o redirecionamento é a saída. */
const POPUP_UNAVAILABLE = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
]);
/** Cancelamentos explícitos: não insistir com outro fluxo. */
const USER_CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}

/** No PWA instalado do iOS o popup costuma falhar; lá qualquer falha cai no redirect. */
function shouldRedirectAfterPopupError(error: unknown): boolean {
  const code = errorCode(error);
  if (POPUP_UNAVAILABLE.has(code)) return true;
  const iosStandalone = isStandaloneDisplay() && isIos(currentPlatform());
  return iosStandalone && !USER_CANCELLED.has(code);
}

export const authService = {
  /** Observa a sessão; chama imediatamente com `local` quando não há Firebase. */
  subscribe(listener: (session: Session) => void): () => void {
    const firebase = getFirebase();
    if (!firebase) {
      listener({ status: 'local' });
      return () => undefined;
    }
    return onAuthStateChanged(firebase.auth, (user) =>
      listener(
        user
          ? {
              status: 'signedIn',
              user: {
                uid: user.uid,
                displayName: user.displayName,
                email: user.email,
                photoURL: user.photoURL,
              },
            }
          : { status: 'signedOut' },
      ),
    );
  },

  async signInWithGoogle(): Promise<void> {
    const firebase = getFirebase();
    if (!firebase) return;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(firebase.auth, provider);
    } catch (error) {
      if (!shouldRedirectAfterPopupError(error)) throw error;
      await signInWithRedirect(firebase.auth, provider);
    }
  },

  async signOut(): Promise<void> {
    const firebase = getFirebase();
    if (firebase) await signOut(firebase.auth);
  },
};
