/** API pública do shell. */
export { AppLayout } from './features/layout/components/AppLayout';
export { SessionProvider, useSession } from './features/auth';
export { PLANNER_DOCS_PATH } from './features/planner-docs/paths';
export { PreferencesGate } from './features/settings';
export { SETTINGS_PATH, settingsPaths } from './features/settings/paths';
export type { Session, SessionUser } from './features/auth';
