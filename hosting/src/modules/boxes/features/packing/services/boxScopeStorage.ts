import { BOX_FILTER_CYCLES, NO_BOX_FILTERS, type BoxFilters } from '../models/box';

export const BOX_FILTERS_KEY = 'nossaMudanca.boxes.filters';
/** Chave antiga ("Todas | Minhas caixas"): 'mine' vira o filtro Minhas. */
export const LEGACY_BOX_SCOPE_KEY = 'nossaMudanca.boxes.scope';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Valor salvo do filtro; só estados conhecidos, o resto é desligado. */
function parseFilter<Key extends keyof BoxFilters>(key: Key, value: unknown): BoxFilters[Key] {
  const states: readonly unknown[] = BOX_FILTER_CYCLES[key];
  return (states.includes(value) ? value : null) as BoxFilters[Key];
}

/** Formato anterior: booleanos "só …"; verdadeiro vira o primeiro estado do filtro. */
const LEGACY_FLAGS = {
  owner: 'mineOnly',
  status: 'openOnly',
  content: 'emptyOnly',
  label: 'unlabeledOnly',
} as const;

/** Lembra os filtros Dono, Situação, Conteúdo e Etiqueta da lista neste aparelho. */
export function createBoxScopeStorage(storage: KeyValueStorage | null) {
  return {
    get: (): BoxFilters => {
      try {
        const raw = storage?.getItem(BOX_FILTERS_KEY);
        if (raw) {
          const parsed = (JSON.parse(raw) ?? {}) as Record<string, unknown>;
          const read = <Key extends keyof BoxFilters>(key: Key): BoxFilters[Key] =>
            parsed[key] !== undefined
              ? parseFilter(key, parsed[key])
              : parsed[LEGACY_FLAGS[key]] === true
                ? (BOX_FILTER_CYCLES[key][0] as BoxFilters[Key])
                : null;
          return {
            owner: read('owner'),
            status: read('status'),
            content: read('content'),
            label: read('label'),
          };
        }
        if (storage?.getItem(LEGACY_BOX_SCOPE_KEY) === 'mine') {
          return { ...NO_BOX_FILTERS, owner: 'mine' };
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
