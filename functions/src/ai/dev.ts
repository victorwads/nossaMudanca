/**
 * Entrada da Genkit Developer UI (`pnpm --filter functions genkit:start`).
 * Usa os emuladores do Firebase (FIRESTORE_EMULATOR_HOST etc.) e as chaves de
 * functions/.secret.local. Sem chave, os flows aparecem na UI mas falham ao rodar.
 * No Run da UI, informe o contexto: {"auth": {"uid": "<uid do emulador>"}}.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { PROJECT_ID } from '../config.js';
import { createAiRuntime } from './runtime.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Genkit dev só roda contra o emulador: defina FIRESTORE_EMULATOR_HOST (ex.: 127.0.0.1:8080).');
}

initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? PROJECT_ID });

const runtime = createAiRuntime(getFirestore());
console.log(`[genkit] provedores com chave: ${runtime.available.join(', ') || 'nenhum (configure functions/.secret.local)'}`);

export const { describePhoto } = runtime.flows;
