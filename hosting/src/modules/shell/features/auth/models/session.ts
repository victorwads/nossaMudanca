export interface SessionUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

/** `local`: sem Firebase configurado; os dados ficam no navegador. */
export type Session =
  | { status: 'local' }
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: SessionUser };
