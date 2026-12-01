/**
 * Escolhas deste aparelho (não sincronizam): o usuário aceitou baixar o modelo aqui e a fila
 * de indexação está pausada aqui.
 */
const CONSENT_KEY = 'nossaMudanca.ai.modelConsent';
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
  consentKey: CONSENT_KEY,
  indexPauseKey: PAUSED_KEY,
  hasModelConsent: () => read(CONSENT_KEY),
  setModelConsent: (value: boolean) => {
    write(CONSENT_KEY, value);
  },
  isIndexPaused: () => read(PAUSED_KEY),
  setIndexPaused: (value: boolean) => {
    write(PAUSED_KEY, value);
  },
};
