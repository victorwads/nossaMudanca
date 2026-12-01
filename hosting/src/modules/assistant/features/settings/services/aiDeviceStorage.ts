/** Pausa da fila de indexação neste aparelho, sem sincronização. */
const PAUSED_KEY = 'nossaMudanca.ai.indexPaused';

function read(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function write(key: string, value: boolean) {
  try {
    if (value) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {
    // Armazenamento indisponível: vale só nesta sessão.
  }
}

export const aiDeviceStorage = {
  indexPauseKey: PAUSED_KEY,
  isIndexPaused: () => read(PAUSED_KEY),
  setIndexPaused: (value: boolean) => {
    write(PAUSED_KEY, value);
  },
};
