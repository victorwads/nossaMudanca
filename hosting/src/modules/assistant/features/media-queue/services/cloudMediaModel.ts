import {
  AgentPlatformBackend,
  getAI,
  getGenerativeModel,
  InferenceMode,
  type Schema,
  type Part,
} from 'firebase/ai';
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import type { FirebaseApp } from 'firebase/app';
import { MediaProcessingError } from './mediaFailures';

export const CLOUD_MEDIA_MODEL = 'gemini-3.8-flash';
// Same public site key and options as the chat provider. The SDK reuses an identical instance.
const DEFAULT_APP_CHECK_SITE_KEY = '6Ldm9DkuAAAAAIw-AiBkvhLa_Y5jxEG9jgbql1yw';
const appChecks = new WeakMap<FirebaseApp, ReturnType<typeof initializeAppCheck>>();

export async function generateMediaInCloud(
  app: FirebaseApp,
  parts: Part[],
  responseSchema: Schema,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  try {
    let appCheck = appChecks.get(app);
    if (!appCheck) {
      const debugToken = import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN;
      if (import.meta.env.DEV && debugToken) {
        Object.assign(globalThis, { FIREBASE_APPCHECK_DEBUG_TOKEN: debugToken });
      }
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(
          import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY ?? DEFAULT_APP_CHECK_SITE_KEY,
        ),
        isTokenAutoRefreshEnabled: true,
      });
      appChecks.set(app, appCheck);
    }
    // Do not send media bytes with a placeholder token when App Check fails.
    await getToken(appCheck);
  } catch (error) {
    throw new MediaProcessingError('appCheck', error);
  }
  signal.throwIfAborted();
  try {
    const model = getGenerativeModel(getAI(app, { backend: new AgentPlatformBackend('global') }), {
      model: CLOUD_MEDIA_MODEL,
      mode: InferenceMode.ONLY_IN_CLOUD,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
    const result = await model.generateContent({ contents: [{ role: 'user', parts }] }, { signal });
    return result.response.text();
  } catch (error) {
    signal.throwIfAborted();
    const message = error instanceof Error ? error.message : '';
    if (/app.?check/i.test(message)) throw new MediaProcessingError('appCheck', error);
    if (/\b429\b|quota|resource.exhausted/i.test(message))
      throw new MediaProcessingError('quota', error);
    throw new MediaProcessingError('cloud', error);
  }
}
