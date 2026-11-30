import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATALOG_COLLECTIONS,
  type CatalogMaterial,
} from '../hosting/src/shared/catalog/types.ts';
import { catalogMaterialSchema, catalogModelSchema } from '../packages/planner-core/src/catalogSchemas.ts';
import { materials, models } from './catalog-data.ts';
import { modelThumbnail } from './catalog-thumbnail.ts';

const projectId = 'nossamudanca';
const storageBucket = 'nossamudanca.firebasestorage.app';
const emulator = process.argv.includes('--emulator');
const sourceArg = process.argv.find((arg) => arg.startsWith('--source='));
const source = resolve(
  sourceArg?.slice('--source='.length) ?? '../appinterface',
);
const adc = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const requireAdmin = createRequire(
  new URL('../functions/package.json', import.meta.url),
);
const { initializeApp, deleteApp } = requireAdmin(
  'firebase-admin/app',
) as typeof import('../functions/node_modules/firebase-admin/lib/app/index');
const { getFirestore } = requireAdmin(
  'firebase-admin/firestore',
) as typeof import('../functions/node_modules/firebase-admin/lib/firestore/index');
const { getStorage } = requireAdmin(
  'firebase-admin/storage',
) as typeof import('../functions/node_modules/firebase-admin/lib/storage/index');

async function withCredentials(action: () => Promise<void>) {
  if (
    emulator ||
    adc ||
    (await readFile(
      join(homedir(), '.config/gcloud/application_default_credentials.json'),
    ).then(
      () => true,
      () => false,
    ))
  )
    return action();
  const cliBin = process.env.FIREBASE_CLI_BIN;
  if (!cliBin)
    throw new Error(
      'Use ADC (gcloud auth application-default login) ou rode via npm exec --package=firebase-tools@15 conforme docs.',
    );
  const { realpath } = await import('node:fs/promises');
  const lib = dirname(await realpath(cliBin));
  const cliAuth = createRequire(fileURLToPath(import.meta.url));
  const { getGlobalDefaultAccount } = cliAuth(join(lib, '../auth.js'));
  const { clientId, clientSecret } = cliAuth(join(lib, '../api.js'));
  const refreshToken = getGlobalDefaultAccount()?.tokens.refresh_token;
  if (!refreshToken)
    throw new Error('Execute firebase login ou configure ADC.');
  const temporary = await mkdtemp(join(tmpdir(), 'nm-catalog-adc-'));
  try {
    const path = join(temporary, 'adc.json');
    await writeFile(
      path,
      JSON.stringify({
        type: 'authorized_user',
        client_id: clientId(),
        client_secret: clientSecret(),
        refresh_token: refreshToken,
      }),
      { mode: 0o600 },
    );
    process.env.GOOGLE_APPLICATION_CREDENTIALS = path;
    await action();
  } finally {
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    await rm(temporary, { force: true, recursive: true });
  }
}

function png(input: Buffer | undefined, ...args: string[]) {
  return execFileSync('magick', [...args, '-strip', 'PNG24:-'], { input });
}

async function seed() {
  const grain = JSON.parse(
    await readFile(join(source, 'src/furnitureGrainSamples.json'), 'utf8'),
  ) as Record<'wood' | 'bamboo', string>;
  const app = initializeApp({ projectId, storageBucket });
  try {
    const bucket = getStorage(app).bucket();
    const db = getFirestore(app);
    async function upload(folder: string, id: string, bytes: Buffer) {
      const hash = createHash('sha256')
        .update(bytes)
        .digest('hex')
        .slice(0, 20);
      const path = `catalog/${folder}/${id}-${hash}.png`;
      try {
        await bucket.file(path).save(bytes, {
          resumable: false,
          preconditionOpts: { ifGenerationMatch: 0 },
          metadata: {
            contentType: 'image/png',
            cacheControl: 'public,max-age=31536000,immutable',
          },
        });
      } catch (error) {
        if (
          typeof error !== 'object' ||
          error === null ||
          !('code' in error) ||
          Number(error.code) !== 412
        )
          throw error;
      }
      return path;
    }
    const surfaces = await Promise.all(
      materials.map(async (surface): Promise<CatalogMaterial> => {
        const id = surface.id;
        let map: Buffer | undefined;
        if (id === 'wood' || id === 'bamboo') {
          const packed = Buffer.from(grain[id], 'base64');
          if (packed.length !== 8192)
            throw new Error(`Invalid furniture grain: ${id}`);
          const gray = Buffer.alloc(16384);
          for (let i = 0; i < gray.length; i++)
            gray[i] =
              210 + 3 * (i % 2 ? packed[i >> 1] & 15 : packed[i >> 1] >> 4);
          map = png(gray, '-size', '256x64', '-depth', '8', 'gray:-');
        } else if (
          id === 'brushed-steel' ||
          id === 'black-wood' ||
          surface.category === 'fabric'
        ) {
          const gray = Buffer.alloc(128 * 128);
          for (let y = 0; y < 128; y++) {
            for (let x = 0; x < 128; x++) {
              const noise =
                (Math.imul(y + 1, 0x85ebca77) ^
                  Math.imul(
                    (id === 'brushed-steel' ? x >> 4 : x) + 1,
                    0x9e3779b1,
                  )) >>>
                28;
              gray[y * 128 + x] =
                surface.category === 'fabric'
                  ? (x % 2 === y % 2 ? 230 : 205) + noise
                  : 233 + noise;
            }
          }
          map = png(gray, '-size', '128x128', '-depth', '8', 'gray:-');
        }
        const thumbnail = await upload(
          'materials',
          `${id}-thumb`,
          png(
            map,
            ...(map
              ? [
                  'png:-',
                  '-resize',
                  '96x96!',
                  '-fill',
                  surface.color,
                  '-colorize',
                  '58',
                ]
              : ['-size', '96x96', `gradient:#ffffff-${surface.color}`]),
          ),
        );
        return {
          ...surface,
          thumbnail,
          ...(map ? { maps: { map: await upload('materials', id, map) } } : {}),
        };
      }),
    );
    const batch = db.batch();
    for (const { id, ...data } of surfaces)
      batch.set(db.collection(CATALOG_COLLECTIONS.materials).doc(id), catalogMaterialSchema.parse(data));
    const modelEntries = await Promise.all(
      models.map(async ({ id, ...data }) => ({
        id,
        ...data,
        thumbnail: await upload(
          'models',
          `${id}-thumb`,
          png(
            Buffer.from(modelThumbnail({ id, ...data }, materials)),
            'msvg:-',
          ),
        ),
      })),
    );
    for (const { id, ...data } of modelEntries)
      batch.set(db.collection(CATALOG_COLLECTIONS.models).doc(id), catalogModelSchema.parse(data));
    await batch.commit();
    console.log(
      `${projectId}: ${models.length} models, ${surfaces.length} materials, ${surfaces.filter((s) => s.maps).length} texture maps.`,
    );
  } finally {
    await deleteApp(app);
  }
}

if (
  emulator !==
    Boolean(
      process.env.FIRESTORE_EMULATOR_HOST &&
      process.env.FIREBASE_STORAGE_EMULATOR_HOST,
    ) ||
  (!emulator &&
    (process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_STORAGE_EMULATOR_HOST))
) {
  throw new Error(
    'Set both emulator hosts with --emulator, or neither for production.',
  );
}
if (!emulator && !process.argv.includes('--production'))
  throw new Error('Explicit confirmation required: --production');
await withCredentials(seed);
