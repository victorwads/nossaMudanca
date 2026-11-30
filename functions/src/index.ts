import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { setGlobalOptions } from 'firebase-functions';
import { onRequest } from 'firebase-functions/v2/https';
import { FirebaseIdentityService } from './auth/identity.js';
import { AppOAuthProvider } from './auth/provider.js';
import { FirestoreOAuthStore } from './auth/store.js';
import { baseUrl, isEmulator, PROJECT_ID, REGION } from './config.js';
import { FirestoreAppTools } from './data/firestore-app-tools.js';
import { FirestorePhotoLinks } from './data/photo-links.js';
import { StoragePhotoFiles } from './data/storage-files.js';
import { createApp } from './http/app.js';

setGlobalOptions({ maxInstances: 10 });

initializeApp({ storageBucket: process.env.STORAGE_BUCKET ?? `${PROJECT_ID}.firebasestorage.app` });

const db = getFirestore();
const base = baseUrl(process.env);
const files = new StoragePhotoFiles(getStorage().bucket());
const links = new FirestorePhotoLinks(db, files, base);

/** Única função HTTP: servidor MCP (Streamable HTTP) + OAuth com login do Firebase Auth. */
export const mcp = onRequest(
  {
    region: REGION,
    invoker: 'public',
    maxInstances: 3,
    timeoutSeconds: 120,
    memory: '2GiB',
    concurrency: 8,
  },
  createApp({
    provider: new AppOAuthProvider(new FirestoreOAuthStore(db), new FirebaseIdentityService(getAuth()), base),
    tools: new FirestoreAppTools(db, files, links),
    resolvePhoto: (token) => links.resolve(token),
    emulator: isEmulator(process.env),
  }),
);
