import type { BoxScope } from '../models/box';

export const BOX_SCOPE_KEY = 'nossaMudanca.boxes.scope';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Lembra a escolha "Todas | Minhas caixas" da lista neste aparelho. */
export function createBoxScopeStorage(storage: KeyValueStorage | null) {
  return {
    get: (): BoxScope => {
      try {
        return storage?.getItem(BOX_SCOPE_KEY) === 'mine' ? 'mine' : 'all';
      } catch {
        return 'all';
      }
    },
    set: (scope: BoxScope) => {
      try {
        storage?.setItem(BOX_SCOPE_KEY, scope);
      } catch {
        // Armazenamento indisponível (modo privado): a escolha vale só nesta sessão.
      }
    },
  };
}

export const boxScopeStorage = createBoxScopeStorage(
  typeof window === 'undefined' ? null : window.localStorage,
);
