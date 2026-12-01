import type { Firestore } from 'firebase/firestore';
import {
  credentialAccountService,
  parseModelId,
} from '../../credentials/services/credentialAccountService';
import type { AnthropicConfig } from './anthropicConfig';

export interface AnthropicAccountSnapshot {
  config: AnthropicConfig;
  /** The model the user picked; null while the newest Haiku applies. */
  storedModel: string | null;
  exists: boolean;
  confirmed: boolean;
  pending: boolean;
}

export function anthropicAccountService(db: Firestore, uid: string) {
  const service = credentialAccountService(db, uid, 'anthropic');
  return {
    subscribe: (next: (value: AnthropicAccountSnapshot) => void, fail: () => void) =>
      service.subscribe(({ values, ...state }) => {
        const storedModel = parseModelId(values.model);
        next({
          ...state,
          storedModel,
          config: { apiKey: values.apiKey, ...(storedModel ? { model: storedModel } : {}) },
        });
      }, fail),
    save: (config: AnthropicConfig) => service.save(config),
    setModel: (model: string) => service.update({ model }),
    remove: (model?: string | null) => service.remove(model ? { model } : {}),
  };
}
