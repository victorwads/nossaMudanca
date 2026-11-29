import { useBoxesNavigation } from '@/modules/boxes/navigation';
import { useTruckNavigation } from '@/modules/truck/navigation';
import type { ModuleNavigation } from '@/shared/navigation/contribution';

/** Composição explícita das contribuições de navegação dos módulos. */
export function useAppNavigation(): ModuleNavigation[] {
  return [useBoxesNavigation(), useTruckNavigation()];
}
