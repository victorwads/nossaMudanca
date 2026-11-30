import { collection, getDocs, type Firestore } from 'firebase/firestore';
import { getDownloadURL, ref, type FirebaseStorage } from 'firebase/storage';
import type { Viewer3DMaterial, Viewer3DModelSource } from '@design/viewer3d';
import { getFirebase } from '@/shared/config/firebase';
import {
  CATALOG_COLLECTIONS,
  type CatalogMaterial,
  type CatalogModel,
  type CatalogSnapshot,
} from './types';

type Source = (
  path: string,
) => Promise<{ rows: { id: string; data: unknown }[]; fromCache: boolean }>;

export function createCatalogService(read: Source, download: (path: string) => Promise<string>) {
  const media = new Map<string, Promise<string>>();
  function assetUrl(path: string): Promise<string> {
    if (
      !path.startsWith('catalog/') ||
      path.split('/').some((segment) => !segment || segment === '.' || segment === '..')
    ) {
      return Promise.reject(new Error('Invalid catalog asset path'));
    }
    const existing = media.get(path);
    if (existing) return existing;
    const pending = download(path).catch((error: unknown) => {
      media.delete(path);
      throw error;
    });
    media.set(path, pending);
    return pending;
  }

  return {
    assetUrl,
    async list(): Promise<CatalogSnapshot> {
      const [models, materials] = await Promise.all([
        read(CATALOG_COLLECTIONS.models),
        read(CATALOG_COLLECTIONS.materials),
      ]);
      return {
        models: models.rows.map(
          ({ id, data }) => ({ ...(data as Omit<CatalogModel, 'id'>), id }) as CatalogModel,
        ),
        materials: materials.rows.map(({ id, data }) => ({
          ...(data as Omit<CatalogMaterial, 'id'>),
          id,
        })),
        fromCache: models.fromCache || materials.fromCache,
      };
    },
    async modelSource(model: CatalogModel): Promise<Viewer3DModelSource> {
      if (model.file) return { type: 'glb', url: await assetUrl(model.file) };
      return { type: 'procedural', parts: model.parts ?? [] };
    },
    async viewerMaterial(material: CatalogMaterial): Promise<Viewer3DMaterial> {
      const { maps, ...surface } = material;
      if (!maps) return surface;
      const resolved: NonNullable<Viewer3DMaterial['maps']> = {};
      await Promise.all(
        (['map', 'normalMap', 'roughnessMap'] as const).map(async (key) => {
          const path = maps[key];
          if (path) {
            try {
              resolved[key] = await assetUrl(path);
            } catch {
              /* PBR tint still renders offline. */
            }
          }
        }),
      );
      return { ...surface, maps: resolved };
    },
  };
}

function firebaseCatalog(db: Firestore, storage: FirebaseStorage) {
  return createCatalogService(
    async (path) => {
      // Firestore is configured with persistent multi-tab IndexedDB and falls back to it offline.
      const snapshot = await getDocs(collection(db, path));
      return {
        rows: snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() })),
        fromCache: snapshot.metadata.fromCache,
      };
    },
    // Existing PWA runtime cache stores metadata and immutable Storage media across sessions.
    (path) => getDownloadURL(ref(storage, path)),
  );
}

let catalog: ReturnType<typeof firebaseCatalog> | null = null;
export function getCatalogService() {
  const firebase = getFirebase();
  if (!firebase) return null;
  catalog ??= firebaseCatalog(firebase.db, firebase.storage);
  return catalog;
}
