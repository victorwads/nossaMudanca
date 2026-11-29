const LAST_MOVE_KEY = 'nossaMudanca.lastMoveId';

export const lastMoveStorage = {
  get: (): string | null => window.localStorage.getItem(LAST_MOVE_KEY),
  set: (moveId: string) => {
    window.localStorage.setItem(LAST_MOVE_KEY, moveId);
  },
};
