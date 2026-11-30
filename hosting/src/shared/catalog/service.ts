import { getBytes, getDownloadURL, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import type { Viewer3DModelSource } from '@design/viewer3d';
import {
  MAX_HOME_MODEL_BYTES,
  modelAssetSchema,
  moveModelsPath,
  type RegisteredModel,
} from '@nossa-mudanca/planner-core';
import { getFirebase } from '@/shared/config/firebase';
import { createMoveModelsStore } from './moveModelsStore';

export async function modelSource(
  model: RegisteredModel,
  moveId: string,
  download: (path: string) => Promise<string>,
): Promise<Viewer3DModelSource> {
  if (model.parts) return { type: 'procedural', parts: model.parts };
  if (!model.file || !modelAssetSchema.safeParse(model.file).success)
    throw new Error('Invalid model path');
  return { type: 'glb', url: await download(`${moveModelsPath(moveId)}/${model.file}`) };
}

function firebaseCatalog(
  db: Parameters<typeof createMoveModelsStore>[0],
  storage: FirebaseStorage,
) {
  const models = createMoveModelsStore(db);
  const assetRef = (moveId: string, path: string) => {
    const file = modelAssetSchema.parse(path);
    return ref(storage, `${moveModelsPath(moveId)}/${file}`);
  };
  return {
    ...models,
    readAsset: (moveId: string, path: string) =>
      getBytes(assetRef(moveId, path), MAX_HOME_MODEL_BYTES),
    writeAsset: async (moveId: string, path: string, bytes: Uint8Array<ArrayBuffer>) => {
      await uploadBytes(assetRef(moveId, path), bytes, { contentType: 'model/gltf-binary' });
    },
    source: (model: RegisteredModel, moveId: string) =>
      modelSource(model, moveId, (path) => getDownloadURL(ref(storage, path))),
  };
}

let catalog: ReturnType<typeof firebaseCatalog> | null = null;
export function getCatalogService() {
  const firebase = getFirebase();
  if (!firebase) return null;
  return (catalog ??= firebaseCatalog(firebase.db, firebase.storage));
}
