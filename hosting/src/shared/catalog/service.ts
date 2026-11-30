import { getDownloadURL, ref, type FirebaseStorage } from 'firebase/storage';
import type { Viewer3DModelSource } from '@design/viewer3d';
import { modelOwnerSchema, type RegisteredModel } from '@nossa-mudanca/planner-core';
import { getFirebase } from '@/shared/config/firebase';
import { createPersonalModelsStore } from './personalModelsStore';

export async function modelSource(
  model: RegisteredModel,
  download: (path: string) => Promise<string>,
): Promise<Viewer3DModelSource> {
  if (model.parts) return { type: 'procedural', parts: model.parts };
  const owner = model.modelOwner;
  if (
    !owner ||
    !modelOwnerSchema.safeParse(owner).success ||
    !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.glb$/i.test(model.file)
  )
    throw new Error('Invalid personal model path');
  return { type: 'glb', url: await download(`users/${owner}/models/${model.file}`) };
}

function firebaseCatalog(
  db: Parameters<typeof createPersonalModelsStore>[0],
  storage: FirebaseStorage,
) {
  const models = createPersonalModelsStore(db);
  return {
    ...models,
    source: (model: RegisteredModel) =>
      modelSource(model, (path) => getDownloadURL(ref(storage, path))),
  };
}

let catalog: ReturnType<typeof firebaseCatalog> | null = null;
export function getCatalogService() {
  const firebase = getFirebase();
  if (!firebase) return null;
  return (catalog ??= firebaseCatalog(firebase.db, firebase.storage));
}
