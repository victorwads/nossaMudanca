import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { getFirebase } from '@/shared/config/firebase';
import type { Session } from '../models/session';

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
    await signInWithPopup(firebase.auth, new GoogleAuthProvider());
  },

  async signOut(): Promise<void> {
    const firebase = getFirebase();
    if (firebase) await signOut(firebase.auth);
  },
};
