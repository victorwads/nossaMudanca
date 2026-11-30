import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectId = "nossamudanca";
const storageBucket = "nossamudanca.firebasestorage.app";
const emulator = process.argv.includes("--emulator");
const adc = process.env.GOOGLE_APPLICATION_CREDENTIALS;

const requireAdmin = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const { initializeApp, deleteApp } = requireAdmin(
  "firebase-admin/app",
) as typeof import("../functions/node_modules/firebase-admin/lib/app/index");
const { getFirestore } = requireAdmin(
  "firebase-admin/firestore",
) as typeof import("../functions/node_modules/firebase-admin/lib/firestore/index");
const { getStorage } = requireAdmin(
  "firebase-admin/storage",
) as typeof import("../functions/node_modules/firebase-admin/lib/storage/index");

async function withCredentials(action: () => Promise<void>) {
  if (
    emulator ||
    adc ||
    (await readFile(
      join(homedir(), ".config/gcloud/application_default_credentials.json"),
    ).then(
      () => true,
      () => false,
    ))
  )
    return action();
  const cliBin = process.env.FIREBASE_CLI_BIN;
  if (!cliBin)
    throw new Error(
      "Use ADC (gcloud auth application-default login) ou rode via npm exec --package=firebase-tools@15 conforme docs.",
    );
  const { realpath } = await import("node:fs/promises");
  const lib = dirname(await realpath(cliBin));
  const cliAuth = createRequire(fileURLToPath(import.meta.url));
  const { getGlobalDefaultAccount } = cliAuth(join(lib, "../auth.js"));
  const { clientId, clientSecret } = cliAuth(join(lib, "../api.js"));
  const refreshToken = getGlobalDefaultAccount()?.tokens.refresh_token;
  if (!refreshToken)
    throw new Error("Execute firebase login ou configure ADC.");
  const temporary = await mkdtemp(join(tmpdir(), "nm-catalog-adc-"));
  try {
    const path = join(temporary, "adc.json");
    await writeFile(
      path,
      JSON.stringify({
        type: "authorized_user",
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

const seedIds = {
  materials: [
    "clear-glass",
    "smoked-glass",
    "wood",
    "bamboo",
    "black-wood",
    "linen",
    "blue-fabric",
    "brushed-steel",
    "chrome",
    "graphite",
  ],
  models: ["sofa", "bed", "table", "chair", "wardrobe", "refrigerator", "tv"],
} as const;

async function retire() {
  const app = initializeApp({ projectId, storageBucket });
  try {
    const db = getFirestore(app);
    const bucket = getStorage(app).bucket();
    const inventory = Object.entries(seedIds).flatMap(([type, ids]) =>
      ids.map((id) => ({ type, id })),
    );
    const docs = (
      await db.getAll(
        ...inventory.map(({ type, id }) =>
          db.doc(`catalog/${type}/items/${id}`),
        ),
      )
    ).filter((doc) => doc.exists);
    const [files] = await bucket.getFiles({ prefix: "catalog/" });
    const isSeeded = (path: string) =>
      inventory.some(({ type, id }) =>
        [id, `${id}-thumb`].some((key) =>
          new RegExp(`^catalog/${type}/${key}-[a-f0-9]{20}[.]png$`).test(path),
        ),
      );
    const seededFiles = files.filter(({ name }) => isSeeded(name));
    console.log(
      `${projectId}: ${docs.length} seeded Firestore documents and ${seededFiles.length} seeded Storage objects; ${files.length - seededFiles.length} unrelated catalog objects untouched.`,
    );
    if (!process.argv.includes("--apply")) return;
    if (docs.length) {
      const batch = db.batch();
      for (const doc of docs)
        batch.delete(doc.ref, { lastUpdateTime: doc.updateTime! });
      await batch.commit();
    }
    await Promise.all(
      seededFiles.map((file) =>
        file.delete({ ifGenerationMatch: file.metadata.generation! }),
      ),
    );
    console.log("Seeded catalog removed.");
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
    "Set both emulator hosts with --emulator, or neither for production.",
  );
}
if (!emulator && !process.argv.includes("--production"))
  throw new Error("Explicit confirmation required: --production");
await withCredentials(retire);
