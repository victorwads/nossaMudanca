import { FieldValue } from 'firebase-admin/firestore';

/** Server-assigned cursor for every business document published to the web replica. */
export const syncStamp = () => ({ syncedAt: FieldValue.serverTimestamp() });
