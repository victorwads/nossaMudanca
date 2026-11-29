import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { getFirebase } from '@/shared/config/firebase';

/**
 * Números fictícios cadastrados no console do Firebase (Authentication → Sign-in
 * method → Phone → números de teste). Usados por agentes de teste automatizados.
 */
const TEST_PHONE_NUMBERS = new Set(['+5511988886666']);

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return raw.trim().startsWith('+') ? `+${digits}` : `+55${digits}`;
}

export const phoneAuthService = {
  /** Envia o SMS (ou simula, para números de teste) e devolve a confirmação pendente. */
  async sendCode(phone: string): Promise<ConfirmationResult> {
    const firebase = getFirebase();
    if (!firebase) throw new Error('Firebase indisponível');
    const { auth } = firebase;
    /*
     * `appVerificationDisabledForTesting` desliga a verificação do reCAPTCHA, o que
     * só é aceito pelo backend para números de TESTE (números reais falhariam).
     * Ativamos apenas nesta tela escondida e apenas para os números de teste, para
     * que um agente automatizado (sem conseguir resolver reCAPTCHA) entre em
     * produção. Números reais seguem pelo fluxo normal com reCAPTCHA invisível,
     * evitando abuso de envio de SMS. No emulador de Auth o reCAPTCHA já é ignorado.
     */
    auth.settings.appVerificationDisabledForTesting = TEST_PHONE_NUMBERS.has(phone);
    // Contêiner efêmero do reCAPTCHA invisível (não há UI visível para ele).
    const container = document.createElement('div');
    document.body.appendChild(container);
    const verifier = new RecaptchaVerifier(auth, container, { size: 'invisible' });
    try {
      return await signInWithPhoneNumber(auth, phone, verifier);
    } finally {
      verifier.clear();
      container.remove();
      auth.settings.appVerificationDisabledForTesting = false;
    }
  },

  async confirmCode(confirmation: ConfirmationResult, code: string): Promise<void> {
    await confirmation.confirm(code.trim());
  },
};
