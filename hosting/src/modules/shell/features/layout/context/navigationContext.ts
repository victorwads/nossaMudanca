import { createContext, useContext } from 'react';
import type { ModuleNavigation } from '@/shared/navigation/contribution';

export const NavigationContext = createContext<readonly ModuleNavigation[]>([]);

export function useModuleNavigation(): readonly ModuleNavigation[] {
  return useContext(NavigationContext);
}
