import { deleteField } from 'firebase/firestore';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';

export type PhotoTextField = 'description' | 'extractedText';

export function clearMediaTextFields(field: PhotoTextField | 'transcript', at: string) {
  const origin =
    field === 'description' ? 'described' : field === 'extractedText' ? 'extracted' : 'transcribed';
  return {
    [field]: deleteField(),
    [`${origin}By`]: deleteField(),
    [`${origin}At`]: deleteField(),
    [`${origin}Source`]: deleteField(),
    reprocessId: crypto.randomUUID(),
    updatedAt: at,
    ...syncStamp(),
  };
}
