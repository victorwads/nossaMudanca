const DISMISSED_KEY = 'nossaMudanca.installOfferDismissed';

export const installDismissStorage = {
  get: (): boolean => {
    try {
      return window.localStorage.getItem(DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  },
  set: () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Armazenamento indisponível: a dica volta na próxima visita.
    }
  },
};
