import { deleteField } from 'firebase/firestore';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { mediaTextOrigin, type MediaTextField } from '../models/boxMediaReset';

export type PhotoTextField = 'description' | 'extractedText';

export function clearMediaTextFields(field: MediaTextField, at: string) {
  return clearMediaTextFieldsTogether([field], at);
}

export function clearMediaTextFieldsTogether(fields: readonly MediaTextField[], at: string) {
  return {
    ...Object.fromEntries(
      fields.flatMap((field) => {
        const origin = mediaTextOrigin[field];
        return [field, `${origin}By`, `${origin}At`, `${origin}Source`].map((key) => [
          key,
          deleteField(),
        ]);
      }),
    ),
    reprocessId: crypto.randomUUID(),
    updatedAt: at,
    ...syncStamp(),
  };
}
