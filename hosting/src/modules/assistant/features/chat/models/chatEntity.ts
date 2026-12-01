import type { AssistantEntity } from '@nossa-mudanca/app-tools';

/** Serializable typed reference: links are derived by the app, never provided by the model. */
export interface ChatEntityRef {
  entity: AssistantEntity;
  name?: string;
  nameEn?: string;
  caption?: string;
}
