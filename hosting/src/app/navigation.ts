import { useApartmentNavigation } from '@/modules/apartment/navigation';
import { useAssistantNavigation } from '@/modules/assistant/navigation';
import { useBoxesNavigation } from '@/modules/boxes/navigation';
import { useMovesNavigation } from '@/modules/moves/navigation';
import { useTruckNavigation } from '@/modules/truck/navigation';
import type { ModuleNavigation } from '@/shared/navigation/contribution';

/** Composição explícita das contribuições de navegação dos módulos. */
export function useAppNavigation(): ModuleNavigation[] {
  return [
    useMovesNavigation(),
    useBoxesNavigation(),
    useTruckNavigation(),
    useApartmentNavigation(),
    useAssistantNavigation(),
  ];
}
