import { readLocalCollection } from '@/shared/config/firestoreLocalFirst';
import { collection, type Firestore } from 'firebase/firestore';
import { getFirebase } from '@/shared/config/firebase';
import { sumMedia, type MediaSizeFields, type MediaUsage } from '../models/mediaUsage';

interface OwnerDocument extends MediaSizeFields {
  photoCount?: number;
}

/** Fotos (da caixa e dos itens) e áudios de todas as caixas ativas da mudança. */
async function loadUsage(db: Firestore, moveId: string): Promise<MediaUsage> {
  const boxes = await readLocalCollection(collection(db, 'moves', moveId, 'boxes'));
  const perBox = await Promise.all(
    boxes.docs
      .filter((box) => !(box.data() as OwnerDocument).deletedAt)
      .map(async (box) => {
        const [photos, audios, items] = await Promise.all([
          readLocalCollection(collection(box.ref, 'photos')),
          readLocalCollection(collection(box.ref, 'audios')),
          readLocalCollection(collection(box.ref, 'items')),
        ]);
        const itemPhotos = await Promise.all(
          items.docs
            .filter((item) => {
              const data = item.data() as OwnerDocument;
              return !data.deletedAt && data.photoCount !== 0;
            })
            .map((item) => readLocalCollection(collection(item.ref, 'photos'))),
        );
        return {
          photos: [photos, ...itemPhotos].flatMap((snapshot) =>
            snapshot.docs.map((photo) => photo.data() as MediaSizeFields),
          ),
          audios: audios.docs.map((audio) => audio.data() as MediaSizeFields),
        };
      }),
  );
  return {
    photos: sumMedia(perBox.flatMap((box) => box.photos)),
    audios: sumMedia(perBox.flatMap((box) => box.audios)),
  };
}

export const mediaUsageService = {
  available: (): boolean => getFirebase() !== null,
  load: async (moveId: string): Promise<MediaUsage> => {
    const firebase = getFirebase();
    if (!firebase) throw new Error('Firebase indisponível no modo local.');
    return loadUsage(firebase.db, moveId);
  },
};
