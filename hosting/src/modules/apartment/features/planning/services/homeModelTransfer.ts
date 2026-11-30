import {
  homeBundleModelSchema,
  MAX_HOME_MODEL_BYTES,
  type HomeBundleModel,
} from '@nossa-mudanca/planner-core';
import type { getCatalogService } from '@/shared/catalog';

export type HomeModelCatalog = NonNullable<ReturnType<typeof getCatalogService>>;

function encode(bytes: Uint8Array) {
  const chunks: string[] = [];
  // Multiple of 3 so intermediate chunks do not add base64 padding.
  const stride = 24 * 1024;
  for (let start = 0; start < bytes.length; start += stride)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(start, start + stride))));
  return chunks.join('');
}

export async function exportHomeModels(service: HomeModelCatalog, moveId: string) {
  const { models } = await service.list(moveId, true);
  const portable: HomeBundleModel[] = [];
  for (const model of models) {
    const glbBase64 = model.file
      ? encode(new Uint8Array(await service.readAsset(moveId, model.file)))
      : undefined;
    portable.push(homeBundleModelSchema.parse({ ...model, glbBase64 }));
  }
  return portable;
}

export async function importHomeModels(
  service: HomeModelCatalog,
  moveId: string,
  models: readonly HomeBundleModel[],
  existing: ReadonlySet<string>,
) {
  for (let start = 0; start < models.length; start += 8) {
    const results = await Promise.allSettled(
      models.slice(start, start + 8).map(async ({ id, glbBase64, ...model }) => {
        if (model.file && glbBase64) {
          const binary = atob(glbBase64);
          const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
          if (bytes.length > MAX_HOME_MODEL_BYTES) throw new Error('GLB exceeds upload limit');
          // A separate path avoids changing existing models that share a Storage file.
          const file = `imports/${crypto.randomUUID()}.glb`;
          await service.writeAsset(moveId, file, bytes);
          model.file = file;
        }
        await service.import(
          moveId,
          id,
          JSON.parse(JSON.stringify(model)) as typeof model,
          existing.has(id) ? 'existing' : 'absent',
        );
      }),
    );
    if (results.some((result) => result.status === 'rejected'))
      throw new Error('Could not save models');
  }
}
