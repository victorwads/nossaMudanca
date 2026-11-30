/** API pública do shell. */
export { AppLayout } from './features/layout/components/AppLayout';
export { SessionProvider, useSession } from './features/auth';
export { PreferencesGate } from './features/settings';
export { SETTINGS_PATH, settingsPaths } from './features/settings/paths';
export type { Session, SessionUser } from './features/auth';
