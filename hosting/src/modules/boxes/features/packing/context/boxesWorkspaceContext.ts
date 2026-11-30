import { useOutletContext } from 'react-router';

export interface BoxesWorkspaceContext {
  refreshList: () => void;
  desktop: boolean;
}

export function useBoxesWorkspace() {
  return useOutletContext<BoxesWorkspaceContext>();
}
