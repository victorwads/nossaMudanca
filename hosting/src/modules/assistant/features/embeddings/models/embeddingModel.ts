import { EMBEDDING_MODEL as SHARED_MODEL } from '@nossa-mudanca/app-tools';
export { documentInput, queryInput } from '@nossa-mudanca/app-tools';

export const EMBEDDING_MODEL = { ...SHARED_MODEL, downloadMegabytes: 230 } as const;
export const LOCAL_PROVIDER = 'local';
