import { NO_BOX_FILTERS, type BoxFilters } from '../models/box';

export const BOX_FILTERS_KEY = 'nossaMudanca.boxes.filters';
/** Chave antiga ("Todas | Minhas caixas"): 'mine' vira o filtro "Só minhas". */
export const LEGACY_BOX_SCOPE_KEY = 'nossaMudanca.boxes.scope';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Lembra os filtros "Só minhas", "Só abertas" e "Só vazias" da lista neste aparelho. */
export function createBoxScopeStorage(storage: KeyValueStorage | null) {
  return {
    get: (): BoxFilters => {
      try {
        const raw = storage?.getItem(BOX_FILTERS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<BoxFilters> | null;
          return {
            mineOnly: parsed?.mineOnly === true,
            openOnly: parsed?.openOnly === true,
            emptyOnly: parsed?.emptyOnly === true,
          };
        }
        if (storage?.getItem(LEGACY_BOX_SCOPE_KEY) === 'mine') {
          return { ...NO_BOX_FILTERS, mineOnly: true };
        }
      } catch {
        // Armazenamento indisponível ou valor corrompido: volta ao padrão (todas).
      }
      return NO_BOX_FILTERS;
    },
    set: (filters: BoxFilters) => {
      try {
        storage?.setItem(BOX_FILTERS_KEY, JSON.stringify(filters));
      } catch {
        // Armazenamento indisponível (modo privado): a escolha vale só nesta sessão.
      }
    },
  };
}

export const boxScopeStorage = createBoxScopeStorage(
  typeof window === 'undefined' ? null : window.localStorage,
);
