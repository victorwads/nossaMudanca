import {
  credentialAccountService,
  parseModelId,
} from '../../credentials/services/credentialAccountService';
import type { Firestore } from 'firebase/firestore';
import type { OpenAiDeviceConfig, OpenAiTier } from './openAiDeviceStorage';

export interface OpenAiAccountSnapshot {
  config: OpenAiDeviceConfig;
  /** The model the user picked; null while the default applies. */
  storedModel: string | null;
  exists: boolean;
  confirmed: boolean;
  pending: boolean;
}

export function openAiAccountService(db: Firestore, uid: string) {
  const service = credentialAccountService(db, uid, 'openai');
  return {
    subscribe: (next: (value: OpenAiAccountSnapshot) => void, fail: () => void) =>
      service.subscribe(({ values, ...state }) => {
        const storedModel = parseModelId(values.model);
        next({
          ...state,
          storedModel,
          config: {
            apiKey: values.apiKey,
            tier: values.tier === 'default' ? 'default' : 'flex',
            ...(storedModel ? { model: storedModel } : {}),
          },
        });
      }, fail),
    save: (config: OpenAiDeviceConfig) => service.save(config),
    setTier: (tier: OpenAiTier) => service.update({ tier }),
    setModel: (model: string) => service.update({ model }),
    // Replace the entire document so the previous secret is absent, not merely hidden.
    remove: (tier: OpenAiTier, model?: string | null) =>
      service.remove({ tier, ...(model ? { model } : {}) }),
    migrate: (config: OpenAiDeviceConfig) => service.migrate(config),
  };
}
